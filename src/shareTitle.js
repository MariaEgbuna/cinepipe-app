// One title as a picture to post, in two shapes: a Post (3:4) and a Pin (9:16).
// The poster is on the left, with the title, facts and genres beside it, and
// the synopsis or a review across the bottom.
//  - the details: the synopsis, with no rating and no date
//  - a review of a movie, or of a show with one season: the rating and the
//    review, with no date
//  - a season of a longer show: "Season 6" under the title, the country and
//    that season's episode count, the rating, the date watched and the
//    review. No year, no show totals and no synopsis.
//  - the whole show, with several rated seasons: a bar for each season beside
//    the poster, and the synopsis underneath
// Each has the title's wide image across the top, when it has one.
// Nothing else from your watches goes in.
import { formatRating, formatRuntime, statusLabel, slug } from './format'
import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  box, drawFooter, loadAssets, newCanvas, pictureColours, sendPictures, spacedText, text, wrap,
} from './shareImage'
import { drawBackdrop, loadBackdrop } from './shareBackdrop'
import { SIZES, frame } from './shareSizes'
import { loadPoster, poster } from './shareTop'
import { ratingColour } from './topRated'

// where everything starts, and the room kept under it for the signature
function edges(look, height) {
  if (look === 'post') return { top: 26, foot: 46 }
  const { top, bottom } = frame({ id: look, height })
  return { top, foot: height - bottom }
}
const POSTER_SHAPE = 2 / 3
const POSTER_RADIUS = 8

// The poster width beside the facts in each shape, the smallest it may shrink to for a
// long review, the biggest size of the text underneath, how small that may go
// before the poster shrinks, and at the very smallest
const BESIDE = {
  post: { poster: 150, least: 120, body: 13, comfortable: 11, smallest: 8.5 },
  pin: { poster: 168, least: 136, body: 14.5, comfortable: 12, smallest: 9 },
}

// A show with bars puts its poster on the left and the title, genres and bars
// beside it, so the whole synopsis can run underneath
const SIDE = {
  post: { posterMax: 210, comfy: 180, least: 150, body: 13, comfortable: 11, smallest: 8.5 },
  pin: { posterMax: 222, comfy: 200, least: 160, body: 14, comfortable: 11.5, smallest: 9 },
}
const SIDE_W = WIDTH - 48 // the synopsis, across the whole picture
const SIDE_GAP = 14 // between the poster and its column
const MIN_BAR = 30
const SUBLINE_STEP = 13
const MAX_SIDE_BAR = 78
const SEASON_H = 19 // "Season 3" under a season's title

// the small writing, the same in both shapes
const SMALL = { pill: { font: `500 10px ${BODY}`, h: 21, padX: 7, gap: 4 }, label: 10, fact: 11.5, factStep: 16 }

// ---- what is shown ----

const hasRating = (watch) => watch.rating !== null && watch.rating !== undefined
const tidy = (review) => review?.replace(/\s+/g, ' ').trim() ?? ''
const hasReview = (watch) => tidy(watch.review) !== ''
// a review keeps its paragraphs, one per line
const paragraphs = (review) => (review ?? '').split('\n').map(tidy).filter(Boolean).join('\n')
const PARAGRAPH_GAP = 0.4 // of a line

// The watches a picture with one rating can be about: every watch of a movie,
// or the watches of the one rated season. A show with several rated seasons
// gets bars, and no review.
function candidatesOf(rows, isMovie) {
  if (isMovie) return rows
  const seasons = new Set(rows.filter(hasRating).map((r) => r.season_no))
  if (seasons.size > 1) return []
  if (seasons.size === 1) return rows.filter((r) => seasons.has(r.season_no))
  return rows
}

// Rows arrive newest first. The picture uses the newest rated watch, so the
// rating and the review always belong to the same watch. Without a rating it
// uses the newest watch that has a review, such as why you dropped something.
function reviewChoices(rows, isMovie) {
  const candidates = candidatesOf(rows ?? [], isMovie)
  return {
    choices: candidates.filter(hasReview),
    auto: candidates.find(hasRating) ?? candidates.find(hasReview) ?? null,
  }
}

// What to show: bars for each rated season, or one watch, or nothing.
// pick is a watch chosen by you, or 'none' for the rating without a review.
function ratingsOf(rows, isMovie, pick, season) {
  const rated = rows.filter(hasRating)
  if (!isMovie && !pick && new Set(rated.map((r) => r.season_no)).size > 1) {
    // the newest rating of each season
    const bySeason = new Map()
    for (const r of rated) {
      if (!bySeason.has(r.season_no)) bySeason.set(r.season_no, Number(r.rating))
    }
    return { kind: 'bars', seasons: [...bySeason].sort(([a], [b]) => a - b) }
  }

  const watch = pick && pick !== 'none' ? pick : reviewChoices(rows, isMovie).auto
  if (!watch) return null
  const rating = hasRating(watch) ? Number(watch.rating) : null
  const review = pick === 'none' ? '' : paragraphs(watch.review)
  if (rating === null && !review) return null
  return { kind: 'one', watch, rating, review, season: !!season }
}

// "Mar 2026", when a watch ended, or started if it has not ended
function monthOf(watch) {
  const date = watch?.end_date || watch?.start_date
  if (!date) return null
  const [y, m] = String(date).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

const seasonsWord = (n) => (Number(n) === 1 ? 'Season' : 'Seasons')
const dot = (parts) => parts.filter(Boolean).join('  \u2022  ')

// The movie's facts: year, country and runtime, then who directed it
function movieFacts(item) {
  const facts = dot([item.year_released, item.country, formatRuntime(item.runtime_mins)])
  return [facts, item.director ? `Directed by ${item.director}` : null].filter(Boolean)
}

// A show's facts: year and country, then how many seasons and episodes it has.
// The counts are a list, so they can be split between them and nowhere else.
function showFacts(item) {
  const total = item.total_seasons
  const episodes = Number(item.total_episodes)
  return [
    dot([item.year_released, item.country]),
    [
      total ? `${total} ${seasonsWord(total)}` : null,
      episodes > 0 ? `${episodes} ${episodes === 1 ? 'Episode' : 'Episodes'}` : null,
    ].filter(Boolean),
  ].filter((line) => line.length)
}

// A season's facts: the country and how many episodes that season has. The
// year and the show's totals are left to the details picture, since the year
// is when the show began, not this season.
function seasonFacts(item, watch) {
  const episodes = Number(watch.total_episodes)
  const count = episodes > 0 ? `${episodes} ${episodes === 1 ? 'Ep' : 'Eps'}` : null
  // a list, so a long country name sends the count to its own line
  return [[item.country, count].filter(Boolean)].filter((line) => line.length)
}

// Everything the picture says, before it is laid out
function specOf({ item, rows, isMovie, pick, season, details }) {
  const c = pictureColours()
  const total = item.total_seasons
  const title = item.title ?? ''
  const synopsis = tidy(item.synopsis)
  // the details picture is only about the title, so it never shows ratings
  const ratings = details ? null : ratingsOf(rows, isMovie, pick, season)

  if (ratings?.kind === 'bars') {
    return {
      // the seasons on one line, the year and country on the next
      subline: [
        total ? `${total} ${seasonsWord(total)}` : null,
        dot([item.year_released, item.country]),
      ].filter(Boolean),
      title,
      genres: (item.genres ?? []).slice(0, 3),
      bodyLabel: synopsis ? 'Synopsis' : null,
      labelColour: c.best,
      body: synopsis,
      bars: ratings.seasons,
    }
  }

  const aSeason = !!ratings && !isMovie && !isOneSeason(item, rows)
  return besideSpec({ item, isMovie, ratings, title, synopsis, aSeason })
}

// The poster beside the facts: the details, or one watch. Only a season of a
// longer show has the date watched.
function besideSpec({ item, isMovie, ratings, title, synopsis, aSeason }) {
  const c = pictureColours()
  const watch = ratings?.watch
  const rating = ratings?.rating ?? null
  const review = ratings?.review ?? ''
  const dropped = watch?.watch_status === 'Dropped'
  // the synopsis is about the whole show, so a season's picture leaves it out
  const body = review || (aSeason ? '' : synopsis)
  const number = aSeason ? watch.season_no : null
  const isSeason = number !== null && number !== undefined
  const month = isSeason ? monthOf(watch) : null

  return {
    beside: true,
    // with no rating or date, the facts sit level with the middle of the poster
    centred: !watch,
    title,
    seasonLine: isSeason ? `Season ${number}` : null,
    meta: isMovie ? movieFacts(item) : isSeason ? seasonFacts(item, watch) : showFacts(item),
    genres: (item.genres ?? []).slice(0, 3),
    rating,
    // without a rating, a review says what happened instead
    status: watch && rating === null ? statusLabel(watch.watch_status, isMovie) : null,
    statusColour: dropped ? c.worst : c.text,
    date: month && (rating === null ? month : dropped ? `Dropped ${month}` : `Watched ${month}`),
    bodyLabel: !body ? null : !review ? 'Synopsis' : dropped && rating === null ? 'Why I dropped it' : 'My review',
    labelColour: review && dropped && rating === null ? c.worst : c.best,
    body,
  }
}

export const isOneSeason = (item, rows) =>
  Math.max(Number(item?.total_seasons) || 0, ...(rows ?? []).map((r) => r.season_no ?? 0)) <= 1

// What to offer when sharing a movie, or a show without several rated seasons:
// the details, then each review, and for a longer show the rating alone. With
// only the details there is nothing to ask. A show with several rated seasons
// has its own list.
export function shareOptions(rows, isMovie, oneSeason) {
  const all = rows ?? []
  const { choices } = reviewChoices(all, isMovie)
  const options = [{ id: 'details' }, ...choices.map((watch) => ({ id: watch.log_id, watch }))]
  if (!isMovie && !oneSeason && candidatesOf(all, isMovie).some(hasRating)) options.push({ id: 'none' })
  return options
}

// What one option asks of the picture
export const pickOf = (option) =>
  option.id === 'details' ? { details: true } : option.id === 'none' ? { pick: 'none' } : { pick: option.watch }

// ---- measuring ----

// The title in the biggest size that fits in two lines. Only a title still too
// long at the smallest size is cut short.
function titleLines(ctx, title, width, sizes, maxLines) {
  for (const size of sizes) {
    ctx.font = `400 ${size}px ${TITLE_SERIF}`
    const lines = wrap(ctx, title, width, Infinity)
    const wordsFit = title.split(' ').every((w) => ctx.measureText(w).width <= width)
    if (wordsFit && lines.length <= maxLines) return { size, lines }
  }
  const size = sizes.at(-1)
  ctx.font = `400 ${size}px ${TITLE_SERIF}`
  return { size, lines: wrap(ctx, title, width, maxLines) }
}

// The synopsis under a show's bars, and the poster height that leaves room for
// it. The poster shrinks first, then the type. Only a very long synopsis loses
// its last sentences, so that it still ends on a full stop. room is what the
// poster and the text share.
function planBody(ctx, string, room, look, width) {
  if (!string) return { lines: [], size: 0, step: 0, h: 0, posterH: Math.min(look.posterMax, room) }

  const tryAt = (body, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = wrap(ctx, body, width, Infinity)
    const step = size + 4.5
    const h = lines.length * step
    return { lines, size, step, h, posterH: Math.min(look.posterMax, room - h) }
  }

  // the type stays comfortable while the poster shrinks, and only goes smaller
  // after the poster is at its least
  for (const [smallest, least] of [
    [look.comfortable, look.comfy],
    [look.comfortable, look.least],
    [look.smallest, look.least],
  ]) {
    for (let size = look.body; size >= smallest; size -= 0.5) {
      const plan = tryAt(string, size)
      if (plan.posterH >= least) return plan
    }
  }

  // from here on something is left out
  const sentences = string.split(/(?<=[.!?])\s+/)
  while (sentences.length > 1) {
    sentences.pop()
    const plan = tryAt(sentences.join(' '), look.smallest)
    if (plan.posterH >= look.least) return plan
  }
  const plan = tryAt(string, look.smallest)
  const max = Math.max(1, Math.floor((room - look.least) / plan.step))
  const lines = wrap(ctx, string, width, max)
  return { ...plan, lines, h: lines.length * plan.step, posterH: look.least }
}

// ---- drawing ----

function drawPoster(ctx, c, img, centre, y, h) {
  const w = h * POSTER_SHAPE
  const x = centre - w / 2
  // shadow sizes are in real pixels, not in picture units
  const scale = ctx.getTransform().a
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.28)'
  ctx.shadowBlur = 16 * scale
  ctx.shadowOffsetY = 5 * scale
  box(ctx, x, y, w, h, c.placeholder, POSTER_RADIUS)
  ctx.restore()
  poster(ctx, img, x, y, w, h, POSTER_RADIUS)
}

// The labels that fit in a row this wide, so a narrow column never overflows
function pillsThatFit(ctx, labels, style, width) {
  ctx.font = style.font
  const shown = []
  let used = 0
  for (const label of labels) {
    const next = used + ctx.measureText(label).width + style.padX * 2 + (shown.length ? style.gap : 0)
    if (next > width) break
    shown.push(label)
    used = next
  }
  return shown
}

// A row of small rounded labels, starting at `left`
function drawPills(ctx, c, labels, y, style, { fill, colour, left }) {
  ctx.font = style.font
  const widths = labels.map((label) => ctx.measureText(label).width + style.padX * 2)
  let x = left
  labels.forEach((label, i) => {
    if (fill) box(ctx, x, y, widths[i], style.h, fill, style.h / 2)
    ctx.strokeStyle = c.line
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(x + 0.5, y + 0.5, widths[i] - 1, style.h - 1, style.h / 2)
    ctx.stroke()
    text(ctx, label, x + widths[i] / 2, y + style.h / 2 + 0.5, style.font, colour, 'center')
    x += widths[i] + style.gap
  })
}

// A bar for each rated season, in the column beside the poster. The bars are
// as tall as the column leaves room for. y is the top of the whole block.
function drawBars(ctx, c, x0, y, width, maxBar, seasons, label) {
  const count = seasons.length
  const many = count > 10
  const best = Math.max(...seasons.map(([, r]) => r))
  const worst = Math.min(...seasons.map(([, r]) => r))
  const space = many ? 3 : 6
  const barW = Math.min(44, (width - space * (count - 1)) / count)
  const base = y + 16 + 12 + maxBar

  spacedText(ctx, 'MY RATING', x0, y + 5, `700 ${label}px ${HEADING}`, c.muted, 1.8, 'left')
  seasons.forEach(([season, rating], i) => {
    const x = x0 + i * (barW + space)
    const height = Math.max(2, (rating / 10) * maxBar)
    const colour = ratingColour(rating)
    ctx.save()
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.roundRect(x, base - height, barW, height, [3, 3, 0, 0])
    ctx.fill()
    ctx.restore()

    // With many seasons only the best and the worst show a number, and every
    // second season shows its label
    if (!many || rating === best || rating === worst) {
      text(ctx, formatRating(rating), x + barW / 2, base - height - 6, `700 9px ${BODY}`, colour, 'center')
    }
    if (!many || i % 2 === 0) {
      text(ctx, many ? String(season) : `S${season}`, x + barW / 2, base + 9, `600 8px ${BODY}`, c.muted, 'center')
    }
  })
}

// The lines above a show's title, split further where the column needs it so
// none runs off the picture. A fact too wide on its own, such as a long
// country name, is split between its words.
function sublineRows(ctx, groups, width, small) {
  ctx.font = `600 ${small.label}px ${HEADING}`
  const wide = (string) => ctx.measureText(string).width + 1.8 * (string.length - 1)
  const rows = []
  for (const group of groups) {
    let joins = false // a group always starts a line of its own
    for (const fact of group.toUpperCase().split('  \u2022  ')) {
      const joined = joins ? `${rows.at(-1)}  \u2022  ${fact}` : fact
      if (joins && wide(joined) <= width) rows[rows.length - 1] = joined
      else if (wide(fact) <= width) rows.push(fact)
      else {
        let row = ''
        for (const word of fact.split(' ')) {
          if (row && wide(`${row} ${word}`) > width) {
            rows.push(row)
            row = word
          } else row = row ? `${row} ${word}` : word
        }
        rows.push(row)
      }
      joins = true
    }
  }
  return rows
}

// What goes in the column beside the poster, and how tall it needs to be
function columnPlan(ctx, spec, width, small) {
  const heading = titleLines(ctx, spec.title, width, [26, 24, 22, 20, 18], 3)
  const lineH = Math.round(heading.size * 1.1)
  const genres = pillsThatFit(ctx, spec.genres ?? [], small.pill, width)
  const subline = sublineRows(ctx, spec.subline, width, small)
  // the line above the title, the title, the genres, then the bars (a label,
  // the ratings above the bars, and the season numbers below them)
  const fixed =
    19 + (subline.length - 1) * SUBLINE_STEP + heading.lines.length * lineH + 10 + (genres.length ? small.pill.h + 14 : 0) + 16 + 12 + 12
  return { subline, heading, lineH, genres, fixed, need: fixed + MIN_BAR }
}

// A show with bars: the poster on the left, its title, genres and bars on the
// right, and the whole synopsis across the bottom. The poster is as big as the
// synopsis lets it be.
function composeSide(ctx, c, spec, { img, backdrop }, look, height) {
  const side = SIDE[look]
  const small = SMALL
  // the narrowest the column can be, to be sure its writing fits
  const narrow = WIDTH - 48 - side.posterMax * POSTER_SHAPE - SIDE_GAP
  const roughly = columnPlan(ctx, spec, narrow, small)
  const sized = {
    ...side,
    posterMax: Math.max(side.posterMax, roughly.need),
    comfy: Math.max(side.comfy, roughly.need),
    least: Math.max(side.least, roughly.need),
  }

  const gap = 18
  const edge = edges(look, height)
  const labelH = spec.bodyLabel ? 18 : 0
  const body = planBody(ctx, spec.body, height - edge.top - edge.foot - gap - labelH, sized, SIDE_W)
  const posterH = body.posterH
  const posterW = posterH * POSTER_SHAPE
  const columnX = 24 + posterW + SIDE_GAP
  const columnW = WIDTH - 24 - columnX
  const col = columnPlan(ctx, spec, columnW, small)
  const maxBar = Math.min(MAX_SIDE_BAR, Math.max(MIN_BAR, posterH - col.fixed))

  const used = posterH + gap + labelH + body.h
  const top = edge.top + Math.max(0, (height - edge.top - edge.foot - used) / 2)

  drawBackdrop(ctx, backdrop, look, top)
  // the poster sits on the left edge of the text, not centred
  drawPoster(ctx, c, img, 24 + posterW / 2, top, posterH)
  let y = top
  col.subline.forEach((row, i) =>
    spacedText(ctx, row, columnX, y + 6 + i * SUBLINE_STEP, `600 ${small.label}px ${HEADING}`, c.muted, 1.8, 'left'),
  )
  y += 19 + (col.subline.length - 1) * SUBLINE_STEP
  col.heading.lines.forEach((line, i) =>
    text(ctx, line, columnX, y + col.lineH * (i + 0.5), `400 ${col.heading.size}px ${TITLE_SERIF}`, c.text),
  )
  y += col.heading.lines.length * col.lineH + 10
  if (col.genres.length) {
    drawPills(ctx, c, col.genres, y, small.pill, { colour: c.text, left: columnX })
  }
  // the bars end level with the bottom of the poster
  const barsTop = top + posterH - (16 + 12 + maxBar + 12)
  drawBars(ctx, c, columnX, barsTop, columnW, maxBar, spec.bars, small.label)

  if (spec.bodyLabel) {
    const labelY = top + posterH + gap + 6
    spacedText(ctx, spec.bodyLabel.toUpperCase(), 24, labelY, `700 ${small.label}px ${HEADING}`, spec.labelColour, 1.8, 'left')
  }
  const textTop = top + posterH + gap + labelH
  body.lines.forEach((line, i) =>
    text(ctx, line, 24, textTop + body.step * (i + 0.5), `${body.size}px ${BODY}`, c.text),
  )
}

// The column beside a movie's poster: the title, facts and genres from the top,
// and the rating and date at the bottom
function besideColumn(ctx, spec, width, small) {
  const heading = titleLines(ctx, spec.title, width, [22, 20, 18, 16], 3)
  const lineH = Math.round(heading.size * 1.15)
  ctx.font = `500 ${small.fact}px ${BODY}`
  const facts = spec.meta.flatMap((line) => {
    if (!Array.isArray(line)) return wrap(ctx, line, width, 4) // room for several directors
    // on one line if it fits, otherwise a line for each part
    const joined = dot(line)
    return ctx.measureText(joined).width <= width ? [joined] : line.flatMap((part) => wrap(ctx, part, width, 2))
  })

  // genres carry on to a second row when one is not enough
  const rows = []
  let left = spec.genres
  while (left.length && rows.length < 2) {
    const shown = pillsThatFit(ctx, left, small.pill, width)
    if (!shown.length) break
    rows.push(shown)
    left = left.slice(shown.length)
  }

  const foot = (spec.rating !== null || spec.status ? 28 : 0) + (spec.date ? 14 : 0)
  const h =
    heading.lines.length * lineH + (spec.seasonLine ? SEASON_H : 0) + 8 + facts.length * small.factStep +
    (rows.length ? 6 + rows.length * (small.pill.h + 4) : 0) +
    (foot ? foot + 8 : 0)
  return { heading, lineH, facts, rows, foot, h }
}

// The wrapped lines of every paragraph, each with how far down it sits, in lines
function layout(ctx, string, width) {
  const lines = []
  let at = 0
  for (const part of string.split('\n').filter(Boolean)) {
    for (const line of wrap(ctx, part, width, Infinity)) {
      lines.push({ line, at })
      at += 1
    }
    at += PARAGRAPH_GAP
  }
  return lines
}

const heightOf = (lines, step) => (lines.length ? (lines.at(-1).at + 1) * step : 0)

// A movie: poster and column side by side, then the text across the full width.
// It always stays on one picture. A long review makes the type smaller, then the
// poster, and only an extremely long one is cut short.
function composeBeside(ctx, c, spec, { img, backdrop }, look, height) {
  const beside = BESIDE[look]
  const small = SMALL
  const textWidth = WIDTH - 48
  const gap = 20
  const edge = edges(look, height)
  const labelH = spec.bodyLabel ? 18 : 0

  const headAt = (posterW) => {
    const x = 24 + posterW + SIDE_GAP
    const column = besideColumn(ctx, spec, WIDTH - 24 - x, small)
    const posterH = posterW / POSTER_SHAPE
    return { posterW, posterH, x, column, h: Math.max(posterH, column.h) }
  }
  const textAt = (head, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = layout(ctx, spec.body ?? '', textWidth)
    const step = size * 1.45
    const room = height - edge.top - edge.foot - head.h - gap - labelH
    return { lines, size, step, room, fits: heightOf(lines, step) <= room }
  }

  let head
  let body
  for (const [posterW, smallest] of [
    [beside.poster, beside.comfortable],
    [beside.least, beside.comfortable],
    [beside.least, beside.smallest],
  ]) {
    head = headAt(posterW)
    for (let size = beside.body; size >= smallest; size -= 0.5) {
      body = textAt(head, size)
      if (body.fits) break
    }
    if (body.fits) break
  }
  if (!body.fits) {
    // whole sentences go first, so it still ends on a full stop
    const sentences = spec.body.split(/(?<=[.!?])(?=\s)/)
    ctx.font = `${body.size}px ${BODY}`
    while (sentences.length > 1) {
      sentences.pop()
      const lines = layout(ctx, sentences.join(''), textWidth)
      if (heightOf(lines, body.step) <= body.room) {
        body.lines = lines
        body.fits = true
        break
      }
    }
  }
  if (!body.fits) {
    ctx.font = `${body.size}px ${BODY}`
    body.lines = body.lines.filter(({ at }) => (at + 1) * body.step <= body.room)
    const last = body.lines.at(-1)
    if (last) last.line = `${last.line.slice(0, -3)}...`
  }

  const { column, x } = head
  // with no text underneath, the poster and facts sit in the middle
  // a Pin is tall, so a short text sits in the middle of it too
  const textH = spec.body ? gap + labelH + heightOf(body.lines, body.step) : 0
  const spare = Math.max(0, (height - edge.top - edge.foot - head.h - textH) / 2)
  const top = edge.top + (spec.body && look === 'post' ? 0 : spare)
  let y = top + (spec.centred ? Math.max(0, (head.h - column.h) / 2) : 0)
  drawBackdrop(ctx, backdrop, look, y)
  drawPoster(ctx, c, img, 24 + head.posterW / 2, top, head.posterH)

  column.heading.lines.forEach((line) => {
    text(ctx, line, x, y + column.lineH / 2, `400 ${column.heading.size}px ${TITLE_SERIF}`, c.text)
    y += column.lineH
  })
  if (spec.seasonLine) {
    text(ctx, spec.seasonLine, x, y + SEASON_H / 2 - 1, `400 16px ${TITLE_SERIF}`, c.best)
    y += SEASON_H
  }
  y += 8
  column.facts.forEach((line) => {
    text(ctx, line, x, y + 7, `500 ${small.fact}px ${BODY}`, c.muted)
    y += small.factStep
  })
  y += 6
  column.rows.forEach((labels) => {
    drawPills(ctx, c, labels, y, small.pill, { colour: c.text, left: x })
    y += small.pill.h + 4
  })

  // the rating and date end level with the bottom of the poster
  y = top + head.h - column.foot
  if (spec.rating !== null) {
    const font = `700 24px ${MONO}`
    const rating = formatRating(spec.rating)
    text(ctx, rating, x, y + 13, font, ratingColour(spec.rating))
    ctx.font = font
    text(ctx, '/ 10', x + ctx.measureText(rating).width + 6, y + 16, `500 ${small.fact}px ${BODY}`, c.muted)
    y += 28
  } else if (spec.status) {
    text(ctx, spec.status, x, y + 14, `700 16px ${HEADING}`, spec.statusColour)
    y += 28
  }
  if (spec.date) text(ctx, spec.date, x, y + 7, `500 ${small.fact}px ${BODY}`, c.muted)

  y = top + head.h + gap
  if (spec.bodyLabel) {
    spacedText(ctx, spec.bodyLabel.toUpperCase(), 24, y + 6, `700 ${small.label}px ${HEADING}`, spec.labelColour, 1.8, 'left')
    y += labelH
  }
  body.lines.forEach(({ line, at }) =>
    text(ctx, line, 24, y + body.step * (at + 0.5), `${body.size}px ${BODY}`, c.text),
  )
}

async function draw({ item, rows, isMovie, pick, season, details }, shape) {
  const [posterImage, backdrop] = await Promise.all([
    // drawn up to 226px wide at 3x, so the usual 342px copy would look soft
    loadPoster(item.poster_path, 'w500'),
    loadBackdrop(item.backdrop_path),
    // text must be measured in its own font
    // the big rating uses a weight that loadAssets does not ask for
    loadAssets()
      .then(() => document.fonts.load(`700 24px ${MONO}`))
      .catch(() => {}),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(shape.height)
  const spec = specOf({ item, rows: rows ?? [], isMovie, pick, season, details })
  const compose = spec.bars ? composeSide : composeBeside
  compose(ctx, c, spec, { img: posterImage, backdrop }, shape.id, shape.height)
  drawFooter(ctx, shape.height)
  return canvas
}

// ---- the pictures ----

// The watches that can have a picture of their own, season 1 first. Rows
// arrive newest first, so the newest watch of a season leads it.
export function seasonChoices(rows) {
  return (rows ?? [])
    .filter((r) => r.season_no !== null && (hasRating(r) || hasReview(r)))
    .sort((a, b) => a.season_no - b.season_no)
}

// Each pick makes one picture. A pick is left out (undefined) to let the
// picture choose, or is one of your watches, or 'none' for the rating without
// a review. season: true makes a watch's picture about its season, and
// details: true makes the picture of the title itself, with no review.
// Returns 'shared', 'cancelled' or 'saved'
export async function shareTitles({ item, rows, isMovie }, picks) {
  const make = async (id) => {
    const shape = SIZES.find((one) => one.id === id)
    const name = slug(item.title) || 'title'
    const used = new Map() // two watches of a season need two file names
    const pictures = []
    for (const { pick, season, details } of picks) {
      const about = season ? `-s${pick.season_no}` : details ? '-details' : ''
      const kind = id === 'post' ? '' : `-${id}`
      const base = `cinepipe-${name}${about}${kind}`
      const count = (used.get(base) ?? 0) + 1
      used.set(base, count)
      pictures.push({
        canvas: await draw({ item, rows, isMovie, pick, season, details }, shape),
        fileName: count > 1 ? `${base}-${count}.png` : `${base}.png`,
      })
    }
    return pictures
  }
  return sendPictures(await make('post'), {
    rows: [{ options: SIZES, value: 'post' }],
    make: ([id]) => make(id),
  })
}

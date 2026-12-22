// One title as a picture to post, in two shapes: a Post (4:5) and a Pin (2:3).
// A movie, or a show with one season, has its poster on the left, with the title, facts, genres, rating and
// date watched beside it, and the synopsis or a review across the bottom.
// A show is centred: the poster, the title in a serif, then what the picture
// is about. That is one of three things:
//  - the details, which are only about the title: the facts, the genres and the
//    synopsis, with no rating or review. It is also what a title with nothing
//    logged yet shows.
//  - a show with several rated seasons: the poster on the left with the title,
//    genres and a bar for each season beside it, and the synopsis underneath
//  - one rating, with its review: one season of a show
// Nothing else from your watches goes in.
import { formatRating, formatRuntime, statusLabel } from './format'
import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  box, drawFooter, fit, loadAssets, newCanvas, pictureColours, sendPictures, spacedText, text, wrap,
} from './shareImage'
import { SIZES } from './shareSizes'
import { loadPoster, poster } from './shareTop'
import { ratingColour } from './topRated'

const TEXT_W = 276 // the width of the synopsis and the review
const TITLE_W = 300
const TOP = 26
const FOOT = 46 // room kept under everything for the signature
const POSTER_SHAPE = 2 / 3
const POSTER_RADIUS = 8

// How big the poster may be in each shape. The poster shrinks to make room for
// a long synopsis, but only down to `comfy` before the type gets smaller, and
// never under `least`. body is the biggest size of the text under the title.
const LOOK = {
  post: { posterMax: 172, comfy: 152, least: 124, body: 11 },
  pin: { posterMax: 226, comfy: 184, least: 150, body: 12 },
}

// The poster width beside the facts in each shape, the smallest it may shrink to for a
// long review, and the biggest size of the text underneath
const BESIDE = {
  post: { poster: 140, least: 112, body: 11 },
  pin: { poster: 168, least: 136, body: 13 },
}

// A show with bars puts its poster on the left and the title, genres and bars
// beside it, so the whole synopsis can run underneath
const SIDE = {
  post: { posterMax: 200, comfy: 176, least: 150, body: 10.5 },
  pin: { posterMax: 216, comfy: 192, least: 160, body: 11.5 },
}
const SIDE_W = WIDTH - 48 // the synopsis, across the whole picture
const SIDE_GAP = 14 // between the poster and its column
const MIN_BAR = 30
const MAX_SIDE_BAR = 78

const PILL = { font: `500 9.5px ${BODY}`, h: 20, padX: 10, gap: 6 }
const SIDE_PILL = { font: `500 8.5px ${BODY}`, h: 19, padX: 7, gap: 4 }
const RATING_PILL = { font: `600 10.5px ${BODY}`, h: 24, padX: 14, gap: 6 }

// ---- what is shown ----

const hasRating = (watch) => watch.rating !== null && watch.rating !== undefined
const tidy = (review) => review?.replace(/\s+/g, ' ').trim() ?? ''
const hasReview = (watch) => tidy(watch.review) !== ''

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
export function reviewChoices(rows, isMovie) {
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
  const review = pick === 'none' ? '' : tidy(watch.review)
  if (rating === null && !review) return null
  return { kind: 'one', watch, rating, review, season: !!season }
}

// Never watched: no logs, and not marked as seen before logging
const isUnwatched = (item, rows, isMovie) =>
  rows.length === 0 &&
  !(isMovie && item.seen_before_logging) &&
  !['Pre-Watched', 'Finished', 'Caught Up'].includes(item.watch_status)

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

// A show's facts: year and country, then how many seasons and episodes it has
function showFacts(item) {
  const total = item.total_seasons
  const episodes = Number(item.total_episodes)
  return [
    dot([item.year_released, item.country]),
    dot([
      total ? `${total} ${seasonsWord(total)}` : null,
      episodes > 0 ? `${episodes} ${episodes === 1 ? 'Episode' : 'Episodes'}` : null,
    ]),
  ].filter(Boolean)
}

// Everything the picture says, before it is laid out
function specOf({ item, rows, isMovie, pick, season, details }) {
  const c = pictureColours()
  const total = item.total_seasons
  const title = item.title ?? ''
  const synopsis = tidy(item.synopsis)
  const unwatched = isUnwatched(item, rows, isMovie)
  // the details picture is only about the title, so it never shows ratings
  const ratings = unwatched || details ? null : ratingsOf(rows, isMovie, pick, season)

  if (isMovie || isOneSeason(item, rows)) {
    return besideSpec({ item, rows, isMovie, ratings, unwatched, details, title, synopsis })
  }

  if (ratings?.kind === 'bars') {
    return {
      subline: dot([
        total ? `${total} ${seasonsWord(total)}` : null,
        item.year_released,
        item.country,
      ]),
      title,
      genres: (item.genres ?? []).slice(0, 3),
      body: synopsis,
      bodyIsReview: false,
      bars: ratings.seasons,
    }
  }

  if (ratings?.kind === 'one') {
    const { watch, rating, review } = ratings
    const of = total ? ` of ${total}` : ''
    const subline =
      watch.season_no !== null && watch.season_no !== undefined
        ? `Season ${watch.season_no}${of}`
        : 'Series Review'
    const month = monthOf(watch)
    const verdict =
      rating !== null ? `${formatRating(rating)} / 10` : statusLabel(watch.watch_status, false)
    const dropped = watch.watch_status === 'Dropped'
    return {
      subline,
      title,
      meta: [],
      ratingPill: dot([verdict, month]),
      // a review without a rating is usually the reason for dropping it
      bodyLabel: review && rating === null ? (dropped ? 'Why I dropped it' : 'My review') : null,
      labelColour: dropped ? c.worst : c.best,
      body: review || synopsis,
      bodyIsReview: !!review,
    }
  }

  // the details: poster, facts, genres and synopsis. No small line above the
  // poster, so it suits a recommendation as well as a title not watched yet.
  return {
    title,
    meta: showFacts(item),
    genres: (item.genres ?? []).slice(0, 3),
    rule: true,
    body: synopsis,
    bodyIsReview: false,
  }
}

// A movie, or a show with one season. The details use the latest rated watch for the rating and
// date; a review uses its own watch's. An unwatched title has neither.
function besideSpec({ item, rows, isMovie, ratings, unwatched, details, title, synopsis }) {
  const c = pictureColours()
  const watch = details ? (unwatched ? null : rows.find(hasRating)) : ratings?.watch
  const rating = watch && hasRating(watch) ? Number(watch.rating) : null
  const review = ratings?.review ?? ''
  const dropped = watch?.watch_status === 'Dropped'
  const month = monthOf(watch)
  const body = review || synopsis

  return {
    beside: true,
    title,
    meta: isMovie ? movieFacts(item) : showFacts(item),
    genres: (item.genres ?? []).slice(0, 3),
    rating,
    // without a rating, a review says what happened instead
    status: watch && rating === null ? statusLabel(watch.watch_status, isMovie) : null,
    statusColour: dropped ? c.worst : c.text,
    date: month && (rating === null ? month : dropped ? `Dropped ${month}` : `Watched ${month}`),
    bodyLabel: !body ? null : !review ? 'Synopsis' : dropped && rating === null ? 'Why I dropped it' : 'My review',
    labelColour: review && dropped && rating === null ? c.worst : c.best,
    body,
    bodyIsReview: !!review,
  }
}

export const isOneSeason = (item, rows) =>
  Math.max(Number(item.total_seasons) || 0, ...(rows ?? []).map((r) => r.season_no ?? 0)) <= 1

// What to offer when sharing a movie, or a show without several rated seasons:
// the details, then each review, and for a longer show the rating alone. For a
// movie or a one-season show the rating is on the details. With only the details there is nothing to ask. A show with several rated seasons has its own list.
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
function titleLines(ctx, title, width = TITLE_W, sizes = [27, 25, 23, 21, 19, 17], maxLines = 2) {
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

// The text under the title (the synopsis or a review) and the poster height
// that leaves room for it. The poster shrinks first, then the type. Only a very
// long synopsis loses its last sentences, so that it still ends on a full stop;
// a review is only cut short with ... at the end. room is what the poster and
// the text share.
function planBody(ctx, string, room, look, isReview, width = TEXT_W) {
  if (!string) return { lines: [], size: 0, step: 0, h: 0, posterH: Math.min(look.posterMax, room) }

  const tryAt = (body, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = wrap(ctx, body, width, Infinity)
    const step = size + 4.5
    const h = lines.length * step
    return { lines, size, step, h, posterH: Math.min(look.posterMax, room - h) }
  }

  // the type goes down to 9 before the poster goes under comfy, and to 8 only
  // after the poster is at its least
  for (const [smallest, least] of [
    [9, look.comfy],
    [9, look.least],
    [8, look.least],
  ]) {
    for (let size = look.body; size >= smallest; size -= 0.5) {
      const plan = tryAt(string, size)
      if (plan.posterH >= least) return plan
    }
  }

  // from here on something is left out
  if (!isReview) {
    const sentences = string.split(/(?<=[.!?])\s+/)
    while (sentences.length > 1) {
      sentences.pop()
      const plan = tryAt(sentences.join(' '), 8)
      if (plan.posterH >= look.least) return plan
    }
  }
  const plan = tryAt(string, 8)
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

// A row of small rounded labels, centred (or from `left` when it is given)
function drawPills(ctx, c, labels, y, style, { fill, colour, left }) {
  ctx.font = style.font
  const widths = labels.map((label) => ctx.measureText(label).width + style.padX * 2)
  const total = widths.reduce((sum, w) => sum + w, 0) + style.gap * (labels.length - 1)
  let x = left ?? (WIDTH - total) / 2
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
function drawBars(ctx, c, x0, y, width, maxBar, seasons) {
  const count = seasons.length
  const many = count > 10
  const best = Math.max(...seasons.map(([, r]) => r))
  const worst = Math.min(...seasons.map(([, r]) => r))
  const space = many ? 3 : 6
  const barW = Math.min(44, (width - space * (count - 1)) / count)
  const base = y + 16 + 12 + maxBar

  spacedText(ctx, 'MY RATING', x0, y + 5, `700 8.5px ${HEADING}`, c.muted, 1.8, 'left')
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

// What goes in the column beside the poster, and how tall it needs to be
function columnPlan(ctx, spec, width) {
  const heading = titleLines(ctx, spec.title, width, [26, 24, 22, 20, 18], 3)
  const lineH = Math.round(heading.size * 1.1)
  const genres = pillsThatFit(ctx, spec.genres ?? [], SIDE_PILL, width)
  // the line above the title, the title, the genres, then the bars (a label,
  // the ratings above the bars, and the season numbers below them)
  const fixed =
    19 + heading.lines.length * lineH + 10 + (genres.length ? SIDE_PILL.h + 14 : 0) + 16 + 12 + 12
  return { heading, lineH, genres, fixed, need: fixed + MIN_BAR }
}

// A show with bars: the poster on the left, its title, genres and bars on the
// right, and the whole synopsis across the bottom. The poster is as big as the
// synopsis lets it be.
function composeSide(ctx, c, spec, img, look, height) {
  const side = SIDE[look.id]
  // the narrowest the column can be, to be sure its writing fits
  const narrow = WIDTH - 48 - side.posterMax * POSTER_SHAPE - SIDE_GAP
  const roughly = columnPlan(ctx, spec, narrow)
  const sized = {
    ...side,
    posterMax: Math.max(side.posterMax, roughly.need),
    comfy: Math.max(side.comfy, roughly.need),
    least: Math.max(side.least, roughly.need),
  }

  const gap = 18
  const body = planBody(ctx, spec.body, height - TOP - FOOT - gap, sized, false, SIDE_W)
  const posterH = body.posterH
  const posterW = posterH * POSTER_SHAPE
  const columnX = 24 + posterW + SIDE_GAP
  const columnW = WIDTH - 24 - columnX
  const col = columnPlan(ctx, spec, columnW)
  const maxBar = Math.min(MAX_SIDE_BAR, Math.max(MIN_BAR, posterH - col.fixed))

  const used = posterH + gap + body.h
  const top = TOP + Math.max(0, (height - TOP - FOOT - used) / 2)

  // the poster sits on the left edge of the text, not centred
  drawPoster(ctx, c, img, 24 + posterW / 2, top, posterH)
  let y = top
  spacedText(ctx, spec.subline.toUpperCase(), columnX, y + 6, `600 8.5px ${HEADING}`, c.muted, 1.8, 'left')
  y += 19
  col.heading.lines.forEach((line, i) =>
    text(ctx, line, columnX, y + col.lineH * (i + 0.5), `400 ${col.heading.size}px ${TITLE_SERIF}`, c.text),
  )
  y += col.heading.lines.length * col.lineH + 10
  if (col.genres.length) {
    drawPills(ctx, c, col.genres, y, SIDE_PILL, { colour: c.text, left: columnX })
  }
  // the bars end level with the bottom of the poster
  const barsTop = top + posterH - (16 + 12 + maxBar + 12)
  drawBars(ctx, c, columnX, barsTop, columnW, maxBar, spec.bars)

  const textTop = top + posterH + gap
  body.lines.forEach((line, i) =>
    text(ctx, line, 24, textTop + body.step * (i + 0.5), `${body.size}px ${BODY}`, c.text),
  )
}

// The column beside a movie's poster: the title, facts and genres from the top,
// and the rating and date at the bottom
function besideColumn(ctx, spec, width) {
  const heading = titleLines(ctx, spec.title, width, [22, 20, 18, 16], 3)
  const lineH = Math.round(heading.size * 1.15)
  ctx.font = `500 10px ${BODY}`
  const facts = spec.meta.flatMap((line) => wrap(ctx, line, width, 2))

  // genres carry on to a second row when one is not enough
  const rows = []
  let left = spec.genres
  while (left.length && rows.length < 2) {
    const shown = pillsThatFit(ctx, left, SIDE_PILL, width)
    if (!shown.length) break
    rows.push(shown)
    left = left.slice(shown.length)
  }

  const foot = (spec.rating !== null || spec.status ? 28 : 0) + (spec.date ? 14 : 0)
  const h =
    heading.lines.length * lineH + 8 + facts.length * 14 +
    (rows.length ? 6 + rows.length * (SIDE_PILL.h + 4) : 0) +
    (foot ? foot + 8 : 0)
  return { heading, lineH, facts, rows, foot, h }
}

// A movie: poster and column side by side, then the text across the full width.
// It always stays on one picture. A long review makes the type smaller, then the
// poster, and only an extremely long one is cut short.
function composeBeside(ctx, c, spec, img, look, height) {
  const beside = BESIDE[look.id]
  const textWidth = WIDTH - 48
  const gap = 20
  const labelH = spec.bodyLabel ? 18 : 0

  const headAt = (posterW) => {
    const x = 24 + posterW + SIDE_GAP
    const column = besideColumn(ctx, spec, WIDTH - 24 - x)
    const posterH = posterW / POSTER_SHAPE
    return { posterW, posterH, x, column, h: Math.max(posterH, column.h) }
  }
  const textAt = (head, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = spec.body ? wrap(ctx, spec.body, textWidth, Infinity) : []
    const step = size * 1.45
    const room = height - TOP - FOOT - head.h - gap - labelH
    return { lines, size, step, room, fits: lines.length * step <= room }
  }

  let head
  let body
  for (const [posterW, smallest] of [
    [beside.poster, 9],
    [beside.least, 9],
    [beside.least, 7.5],
  ]) {
    head = headAt(posterW)
    for (let size = beside.body; size >= smallest; size -= 0.5) {
      body = textAt(head, size)
      if (body.fits) break
    }
    if (body.fits) break
  }
  if (!body.fits) {
    const max = Math.max(1, Math.floor(body.room / body.step))
    ctx.font = `${body.size}px ${BODY}`
    body.lines = wrap(ctx, spec.body, textWidth, max)
  }

  const { column, x } = head
  drawPoster(ctx, c, img, 24 + head.posterW / 2, TOP, head.posterH)

  let y = TOP
  column.heading.lines.forEach((line) => {
    text(ctx, line, x, y + column.lineH / 2, `400 ${column.heading.size}px ${TITLE_SERIF}`, c.text)
    y += column.lineH
  })
  y += 8
  column.facts.forEach((line) => {
    text(ctx, line, x, y + 7, `500 10px ${BODY}`, c.muted)
    y += 14
  })
  y += 6
  column.rows.forEach((labels) => {
    drawPills(ctx, c, labels, y, SIDE_PILL, { colour: c.text, left: x })
    y += SIDE_PILL.h + 4
  })

  // the rating and date end level with the bottom of the poster
  y = TOP + head.h - column.foot
  if (spec.rating !== null) {
    const font = `700 24px ${MONO}`
    const rating = formatRating(spec.rating)
    text(ctx, rating, x, y + 13, font, ratingColour(spec.rating))
    ctx.font = font
    text(ctx, '/ 10', x + ctx.measureText(rating).width + 6, y + 16, `500 10px ${BODY}`, c.muted)
    y += 28
  } else if (spec.status) {
    text(ctx, spec.status, x, y + 14, `700 16px ${HEADING}`, spec.statusColour)
    y += 28
  }
  if (spec.date) text(ctx, spec.date, x, y + 7, `500 10px ${BODY}`, c.muted)

  y = TOP + head.h + gap
  if (spec.bodyLabel) {
    spacedText(ctx, spec.bodyLabel.toUpperCase(), 24, y + 6, `700 8.5px ${HEADING}`, spec.labelColour, 1.8, 'left')
    y += labelH
  }
  body.lines.forEach((line, i) =>
    text(ctx, line, 24, y + body.step * (i + 0.5), `${body.size}px ${BODY}`, c.text),
  )
}

// Puts the blocks in order from the top: each has a height and the space after it.
// The poster and the text take what the rest leaves, so every picture is full.
function compose(ctx, c, spec, img, look, height) {
  if (spec.beside) return composeBeside(ctx, c, spec, img, look, height)
  if (spec.bars) return composeSide(ctx, c, spec, img, look, height)
  const middle = WIDTH / 2
  const heading = titleLines(ctx, spec.title)
  const lineH = Math.round(heading.size * 1.12)

  const blocks = []
  const add = (h, gap, draw) => {
    const block = { h, gap, draw }
    blocks.push(block)
    return block
  }

  if (spec.kicker) {
    add(12, 14, (y) =>
      spacedText(ctx, spec.kicker.toUpperCase(), middle, y + 6, `700 9.5px ${HEADING}`, spec.kickerColour, 2.2),
    )
  }
  let posterH = look.posterMax
  const posterBlock = add(0, 14, (y) => drawPoster(ctx, c, img, middle, y, posterH))
  if (spec.subline) {
    add(12, 7, (y) =>
      spacedText(ctx, spec.subline.toUpperCase(), middle, y + 6, `600 8.5px ${HEADING}`, c.muted, 1.8),
    )
  }
  const hasFacts = spec.meta?.length > 0
  add(heading.lines.length * lineH, hasFacts || spec.genres?.length || spec.ratingPill ? 6 : 14, (y) => {
    heading.lines.forEach((line, i) =>
      text(ctx, line, middle, y + lineH * (i + 0.5), `400 ${heading.size}px ${TITLE_SERIF}`, c.text, 'center'),
    )
  })
  if (hasFacts) {
    spec.meta.forEach((line, i) => {
      const last = i === spec.meta.length - 1
      add(14, last ? 10 : 0, (y) => {
        ctx.font = `500 10.5px ${BODY}`
        text(ctx, fit(ctx, line, TITLE_W), middle, y + 7, `500 10.5px ${BODY}`, c.muted, 'center')
      })
    })
  }
  if (spec.genres?.length) {
    add(PILL.h, 12, (y) => drawPills(ctx, c, spec.genres, y, PILL, { colour: c.text }))
  }
  if (spec.ratingPill) {
    add(RATING_PILL.h, 14, (y) =>
      drawPills(ctx, c, [spec.ratingPill], y, RATING_PILL, { fill: c.card, colour: c.text }),
    )
  }
  if (spec.rule) {
    add(1, 14, (y) => {
      ctx.fillStyle = c.rule
      ctx.fillRect((WIDTH - TEXT_W) / 2, y, TEXT_W, 1)
    })
  }
  if (spec.bodyLabel) {
    add(12, 4, (y) =>
      spacedText(ctx, spec.bodyLabel.toUpperCase(), middle, y + 6, `700 8.5px ${HEADING}`, spec.labelColour, 1.8),
    )
  }
  let body = { lines: [], size: 0, step: 0, h: 0 }
  const bodyBlock = spec.body
    ? add(0, 0, (y) =>
        body.lines.forEach((line, i) =>
          text(ctx, line, middle, y + body.step * (i + 0.5), `${body.size}px ${BODY}`, c.text, 'center'),
        ),
      )
    : null
  blocks.at(-1).gap = 0

  // what is left for the poster and the text once everything else is placed
  const fixed = blocks.reduce(
    (sum, b) => sum + b.gap + (b === posterBlock || b === bodyBlock ? 0 : b.h),
    0,
  )
  const room = height - TOP - FOOT - fixed
  body = planBody(ctx, spec.body, room, look, spec.bodyIsReview)
  posterH = body.posterH
  posterBlock.h = posterH
  if (bodyBlock) bodyBlock.h = body.h

  // spare room, if any, goes above and below
  const used = blocks.reduce((sum, b) => sum + b.h + b.gap, 0)
  let y = TOP + Math.max(0, (height - TOP - FOOT - used) / 2)
  for (const block of blocks) {
    block.draw(y)
    y += block.h + block.gap
  }
}

async function draw({ item, rows, isMovie, pick, season, details }, shape) {
  const [posterImage] = await Promise.all([
    // drawn up to 226px wide at 3x, so the usual 342px copy would look soft
    loadPoster(item.poster_path, 'w500'),
    // text must be measured in its own font
    // the big rating uses a weight that loadAssets does not ask for
    loadAssets()
      .then(() => document.fonts.load(`700 24px ${MONO}`))
      .catch(() => {}),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(shape.height)
  const spec = specOf({ item, rows: rows ?? [], isMovie, pick, season, details })
  compose(ctx, c, spec, posterImage, { ...LOOK[shape.id], id: shape.id }, shape.height)
  drawFooter(ctx, shape.height)
  return canvas
}

// ---- the pictures ----

const slug = (title) =>
  String(title ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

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

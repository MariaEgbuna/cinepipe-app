// One title as a picture to post, in two shapes: a Post (4:5) and a Pin (2:3).
// Everything is centred: the poster, the title in a serif, then what the
// picture is about. That is one of three things:
//  - a title with nothing to say yet (on my list, now watching, or just seen):
//    the facts, the genres and the synopsis
//  - a show with several rated seasons: its synopsis and a bar for each season
//  - one rating, with its review: a movie, or one season of a show
// Nothing else from your watches goes in.
import { formatRating, formatRuntime, statusLabel } from './format'
import {
  BODY, HEADING, TITLE_SERIF, WIDTH,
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

const PILL = { font: `500 9.5px ${BODY}`, h: 20, padX: 10, gap: 6 }
const RATING_PILL = { font: `600 10.5px ${BODY}`, h: 24, padX: 14, gap: 6 }
const MAX_BAR = 32 // the height of a 10.0
const BARS_H = 62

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

function showFacts(item) {
  const total = item.total_seasons
  return [
    dot([item.year_released, item.country, total ? `${total} ${seasonsWord(total)}` : null]),
  ].filter(Boolean)
}

// Everything the picture says, before it is laid out
function specOf({ item, rows, isMovie, pick, season }) {
  const c = pictureColours()
  const kind = isMovie ? 'Movie' : 'Series'
  const total = item.total_seasons
  const title = item.title ?? ''
  const synopsis = tidy(item.synopsis)
  const unwatched = isUnwatched(item, rows, isMovie)
  const ratings = unwatched ? null : ratingsOf(rows, isMovie, pick, season)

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
    const subline = isMovie
      ? 'Movie Review'
      : watch.season_no !== null && watch.season_no !== undefined
        ? `Season ${watch.season_no}${of}`
        : 'Series Review'
    const month = monthOf(watch)
    const verdict =
      rating !== null ? `${formatRating(rating)} / 10` : statusLabel(watch.watch_status, isMovie)
    const dropped = watch.watch_status === 'Dropped'
    return {
      subline,
      title,
      meta: isMovie ? movieFacts(item) : [],
      ratingPill: dot([verdict, month]),
      // a review without a rating is usually the reason for dropping it
      bodyLabel: review && rating === null ? (dropped ? 'Why I dropped it' : 'My review') : null,
      labelColour: dropped ? c.worst : c.best,
      body: review || synopsis,
      bodyIsReview: !!review,
    }
  }

  // nothing to say yet
  const nothingYet = !rows.some((r) => hasRating(r) || hasReview(r))
  const now = nothingYet ? rows.find((r) => r.watch_status === 'Ongoing') : null
  let kicker
  if (unwatched) {
    kicker = `On my list \u2022 ${kind}`
  } else if (now) {
    const of = total ? ` of ${total}` : ''
    kicker = `Now watching \u2022 ${isMovie ? 'Movie' : `Season ${now.season_no}${of}`}`
  } else if (item.watch_status === 'Dropped') {
    kicker = `Dropped \u2022 ${kind}`
  } else if (isMovie) {
    const month = monthOf(rows[0])
    kicker = month ? `Watched ${month} \u2022 Movie` : 'Movie'
  } else {
    const [done, all] = String(item.progress ?? '').split('/').map((n) => n.trim())
    kicker = all ? `Series \u2022 ${done} of ${all} ${seasonsWord(all)}` : 'Series'
  }
  return {
    kicker,
    kickerColour: item.watch_status === 'Dropped' && !unwatched ? c.worst : c.best,
    title,
    meta: isMovie ? movieFacts(item) : showFacts(item),
    genres: (item.genres ?? []).slice(0, 3),
    rule: true,
    body: synopsis,
    bodyIsReview: false,
  }
}

// ---- measuring ----

// The title in the biggest size that fits in two lines. Only a title still too
// long at the smallest size is cut short.
function titleLines(ctx, title) {
  for (const size of [27, 25, 23, 21, 19, 17]) {
    ctx.font = `400 ${size}px ${TITLE_SERIF}`
    const lines = wrap(ctx, title, TITLE_W, Infinity)
    const wordsFit = title.split(' ').every((w) => ctx.measureText(w).width <= TITLE_W)
    if (wordsFit && lines.length <= 2) return { size, lines }
  }
  ctx.font = `400 17px ${TITLE_SERIF}`
  return { size: 17, lines: wrap(ctx, title, TITLE_W, 2) }
}

// The text under the title (the synopsis or a review) and the poster height
// that leaves room for it. The poster shrinks first, then the type. Only a very
// long synopsis loses its last sentences, so that it still ends on a full stop;
// a review is only cut short with ... at the end. room is what the poster and
// the text share.
function planBody(ctx, string, room, look, isReview) {
  if (!string) return { lines: [], size: 0, step: 0, h: 0, posterH: Math.min(look.posterMax, room) }

  const tryAt = (body, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = wrap(ctx, body, TEXT_W, Infinity)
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
  const lines = wrap(ctx, string, TEXT_W, max)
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

// A row of small rounded labels, centred
function drawPills(ctx, c, labels, y, style, { fill, colour }) {
  ctx.font = style.font
  const widths = labels.map((label) => ctx.measureText(label).width + style.padX * 2)
  const total = widths.reduce((sum, w) => sum + w, 0) + style.gap * (labels.length - 1)
  let x = (WIDTH - total) / 2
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

// A bar for each rated season, with its rating above and its number below
function drawBars(ctx, c, y, seasons) {
  const count = seasons.length
  const many = count > 10
  const best = Math.max(...seasons.map(([, r]) => r))
  const worst = Math.min(...seasons.map(([, r]) => r))
  const space = many ? 3 : 7
  const inner = TITLE_W
  const width = Math.min(40, (inner - space * (count - 1)) / count)
  const startX = (WIDTH - (width * count + space * (count - 1))) / 2
  const base = y + 12 + 9 + MAX_BAR

  spacedText(ctx, 'MY RATING', WIDTH / 2, y + 5, `700 8.5px ${HEADING}`, c.muted, 1.8)
  seasons.forEach(([season, rating], i) => {
    const x = startX + i * (width + space)
    const height = Math.max(2, (rating / 10) * MAX_BAR)
    const colour = ratingColour(rating)
    ctx.save()
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.roundRect(x, base - height, width, height, [3, 3, 0, 0])
    ctx.fill()
    ctx.restore()

    // With many seasons only the best and the worst show a number, and every
    // second season shows its label
    if (!many || rating === best || rating === worst) {
      text(ctx, formatRating(rating), x + width / 2, base - height - 6, `700 9px ${BODY}`, colour, 'center')
    }
    if (!many || i % 2 === 0) {
      text(ctx, many ? String(season) : `S${season}`, x + width / 2, base + 9, `600 8px ${BODY}`, c.muted, 'center')
    }
  })
}

// Puts the blocks in order from the top: each has a height and the space after it.
// The poster and the text take what the rest leaves, so every picture is full.
function compose(ctx, c, spec, img, look, height) {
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
    ? add(0, spec.bars ? 10 : 0, (y) =>
        body.lines.forEach((line, i) =>
          text(ctx, line, middle, y + body.step * (i + 0.5), `${body.size}px ${BODY}`, c.text, 'center'),
        ),
      )
    : null
  if (spec.bars) add(BARS_H, 0, (y) => drawBars(ctx, c, y, spec.bars))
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

async function draw({ item, rows, isMovie, pick, season }, shape) {
  const [posterImage] = await Promise.all([
    // drawn up to 226px wide at 3x, so the usual 342px copy would look soft
    loadPoster(item.poster_path, 'w500'),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(shape.height)
  const spec = specOf({ item, rows: rows ?? [], isMovie, pick, season })
  compose(ctx, c, spec, posterImage, LOOK[shape.id], shape.height)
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
// a review. season: true makes a watch's picture about its season.
// Returns 'shared', 'cancelled' or 'saved'
export async function shareTitles({ item, rows, isMovie }, picks) {
  const make = async (id) => {
    const shape = SIZES.find((one) => one.id === id)
    const name = slug(item.title) || 'title'
    const used = new Map() // two watches of a season need two file names
    const pictures = []
    for (const { pick, season } of picks) {
      const about = season ? `-s${pick.season_no}` : ''
      const kind = id === 'post' ? '' : `-${id}`
      const base = `cinepipe-${name}${about}${kind}`
      const count = (used.get(base) ?? 0) + 1
      used.set(base, count)
      pictures.push({
        canvas: await draw({ item, rows, isMovie, pick, season }, shape),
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

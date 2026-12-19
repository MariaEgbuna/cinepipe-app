// One title as a 4:5 picture (1080 x 1350): a headline (Season, Series or Movie
// Review), the poster with its facts beside it, the synopsis, and your ratings. A show with several rated seasons shows
// a bar for each, unless you asked for one season's picture. A movie, or a show with one rated season, shows its rating
// beside the review of the same watch. Nothing else from your watches goes in.
import { currentTheme } from './theme'
import { formatRating, formatRuntime, statusLabel, statusTone } from './format'
import {
  BODY, HEADING, MONO, WIDTH,
  box, drawHandle, drawLogo, loadAssets, newCanvas, pictureColours, sendPictures, text, wrap,
} from './shareImage'
import { fitReview } from './shareMonth'
import { SIZES as SHARED_SIZES } from './shareSizes'
import { loadPoster, poster } from './shareTop'
import { ratingColour } from './topRated'

const PAD = 24
const TOP = 24
const LOGO = 44 // as on the other pictures, with a headline beside it

// The poster, and the column of facts beside it, which is exactly as tall.
// The poster gets smaller when the synopsis needs the room.
const POSTER_Y = 78
const POSTER_MAX = 200
const POSTER_COMFY = 170 // try smaller synopsis type before going under this
const POSTER_MIN = 140
const POSTER_SHAPE = 133 / 200
const COLUMN_GAP = 16
const GAP = 10 // above and below the synopsis
const CARD_H = 90
const REVIEW_BOTTOM = PAD // a review's card reaches down to the margin
const CARD_PAD = 13

// The shapes to post in, taken from the shared list so a size is only ever
// written once. Post is 4:5. Story is 9:16, kept clear of what Instagram lays
// over the top and bottom. Pin is 2:3, with the most room. This picture counts
// its height without the story inset and lists Story before Pin.
const SIZES = ['post', 'story', 'pin'].map((id) => {
  const { label, height, inset } = SHARED_SIZES.find((one) => one.id === id)
  return { id, label, height: height - inset * 2, inset }
})
const MAX_BAR = 33 // the height of a 10.0

const LABEL_W = 54 // beside the values, when the title is long
const MIN_GAP = 4 // the least space between two facts

// Status dots, in words the canvas can use (it cannot read the page's CSS)
const TONES = {
  dark: { done: '#5fd3a5', watching: '#8ea2ff', dropped: '#fb7b7b', hold: '#ffc72c', unseen: '#a1a1aa' },
  light: { done: '#0f7a55', watching: '#4453c9', dropped: '#bd2626', hold: '#855900', unseen: '#55555e' },
}

// The title starts big. If it needs too many lines it steps down, and past
// 20px the facts also change from a label above each value to a label beside
// it, which saves the height for a third line of title. Only a title that is
// still too long at 16px is cut short. One long word, such as Bloodhounds,
// also steps the size down until it fits the column.
const TITLE_TRIES = [
  { size: 24, lines: 2, beside: false },
  { size: 22, lines: 2, beside: false },
  { size: 20, lines: 2, beside: false },
  { size: 19, lines: 3, beside: true },
  { size: 18, lines: 3, beside: true },
  { size: 17, lines: 3, beside: true },
  { size: 16, lines: 3, beside: true },
]

// letter spacing for the small capitals, as the other pictures do it
const spaced = (string) => string.split('').join(' ')

// ---- the facts beside the poster ----

// season is the watch a single season's picture is about
function factsOf(item, isMovie, season) {
  const facts = isMovie
    ? [
        ['YEAR', item.year_released],
        ['COUNTRY', item.country],
        ['RUNTIME', formatRuntime(item.runtime_mins)],
        ['DIRECTOR', item.director],
        ['GENRE', item.genres?.length > 0 ? item.genres.join(', ') : null],
      ]
    : [
        ['YEAR', item.year_released],
        ['COUNTRY', item.country],
        ['WATCHED', season ? monthOf(season) : null],
        ['PLATFORM', item.platform],
        ['GENRE', item.genres?.length > 0 ? item.genres.join(', ') : null],
      ]
  return facts
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([label, value]) => [label, String(value)])
}

function measureFacts(ctx, facts, beside, width) {
  ctx.font = `11px ${BODY}`
  return facts.map(([label, value]) => {
    const lines = wrap(ctx, value, beside ? width - LABEL_W : width, 2)
    const valueHeight = lines.length * 13
    return { label, lines, height: beside ? valueHeight : 10 + valueHeight }
  })
}

// Picks the biggest title that fits with the facts, and the even space
// between the title and each fact
function planColumn(ctx, title, hasStatus, facts, column) {
  const statusHeight = hasStatus ? 5 + 12 : 0
  let plan = null
  for (const [i, tryout] of TITLE_TRIES.entries()) {
    const isLast = i === TITLE_TRIES.length - 1
    ctx.font = `800 ${tryout.size}px ${HEADING}`
    const all = wrap(ctx, title, column.width, Infinity)
    // the last size cuts the title instead of failing
    const lines = isLast ? wrap(ctx, title, column.width, tryout.lines) : all
    // wrap cuts a word wider than the column, so check the words themselves
    const wordsFit = title.split(' ').every((w) => ctx.measureText(w).width <= column.width)
    const lineHeight = Math.round(tryout.size * 1.08)
    const rows = measureFacts(ctx, facts, tryout.beside, column.width)
    const used =
      lines.length * lineHeight + statusHeight + rows.reduce((sum, r) => sum + r.height, 0)
    const gap = rows.length > 0 ? (column.height - used) / rows.length : 0
    const fits = used + rows.length * 2 <= column.height
    plan = { ...tryout, lines, lineHeight, rows, fits, gap: Math.max(2, gap) }
    if (wordsFit && lines.length <= tryout.lines && gap >= MIN_GAP) break
  }
  return plan
}

function drawColumn(ctx, c, plan, status, column) {
  let y = POSTER_Y
  plan.lines.forEach((line, i) => {
    text(ctx, line, column.x, y + plan.lineHeight * (i + 0.5), `800 ${plan.size}px ${HEADING}`, c.text)
  })
  y += plan.lines.length * plan.lineHeight

  if (status) {
    y += 5
    ctx.fillStyle = status.colour
    ctx.beginPath()
    ctx.arc(column.x + 2.5, y + 6, 2.5, 0, Math.PI * 2)
    ctx.fill()
    text(ctx, status.label, column.x + 9, y + 6, `10px ${BODY}`, status.colour)
    y += 12
  }

  for (const row of plan.rows) {
    y += plan.gap
    const labelFont = `600 7px ${MONO}`
    if (plan.beside) {
      text(ctx, spaced(row.label), column.x, y + 6.5, labelFont, c.faint)
      row.lines.forEach((line, i) =>
        text(ctx, line, column.x + LABEL_W, y + 13 * i + 6.5, `11px ${BODY}`, c.text),
      )
    } else {
      text(ctx, spaced(row.label), column.x, y + 4, labelFont, c.faint)
      row.lines.forEach((line, i) =>
        text(ctx, line, column.x, y + 10 + 13 * i + 6.5, `11px ${BODY}`, c.text),
      )
    }
    y += row.height
  }
}

// ---- the ratings ----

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
  return {
    kind: 'one',
    rating,
    review,
    caption: isMovie ? watch.score_verdict || '' : season ? '' : `Season ${watch.season_no}`,
    // a review without a rating is usually the reason for dropping it
    label: rating === null ? (watch.watch_status === 'Dropped' ? 'WHY I DROPPED IT' : 'MY REVIEW') : 'MY RATING',
  }
}

const SCORE_FONT = `600 34px ${MONO}`
const CAPTION_FONT = `600 8px ${MONO}`
const CAPTION_W = 72 // a longer verdict takes two lines

// How wide the number beside a review is, so the review gets all the rest
function scoreColumn(ctx, rating, caption) {
  if (rating === null) return { width: 0, lines: [] }
  ctx.font = CAPTION_FONT
  const lines = caption ? wrap(ctx, caption, CAPTION_W, 2) : []
  const widths = lines.map((line) => ctx.measureText(line).width)
  ctx.font = SCORE_FONT
  return { width: Math.max(ctx.measureText(formatRating(rating)).width, ...widths), lines }
}

// where the review's text starts
const reviewStart = (column) => PAD + CARD_PAD + (column.width ? column.width + 11 : 0) + 10.5

const leastCard = (ratings) => {
  if (ratings?.kind !== 'one' || !ratings.review) return CARD_H
  return ratings.rating !== null ? 84 : 66
}

// The height the card would like, with the review at a readable size
function cardNeed(ctx, ratings) {
  if (ratings?.kind !== 'one' || !ratings.review) return CARD_H
  const column = scoreColumn(ctx, ratings.rating, ratings.caption)
  ctx.font = `10px ${BODY}`
  const lines = wrap(ctx, ratings.review, WIDTH - PAD - CARD_PAD - reviewStart(column), Infinity)
  return Math.min(130, Math.max(leastCard(ratings), 37 + lines.length * 14))
}

function drawRatings(ctx, c, top, ratings, bottom) {
  // A review gets the card's full depth and the biggest type that fits, since
  // it is the part people read
  const reviewing = ratings?.kind === 'one' && !!ratings.review
  const cardH = bottom - REVIEW_BOTTOM - top
  // without a review, what is in a taller card sits in its middle
  const middle = top + (cardH - CARD_H) / 2
  box(ctx, PAD, top, WIDTH - PAD * 2, cardH, c.card, 9)
  const left = PAD + CARD_PAD
  const right = WIDTH - PAD - CARD_PAD
  const label = ratings?.label ?? 'MY RATING'
  const dropped = label === 'WHY I DROPPED IT'
  // the colour of the rating, and of the label and bar beside a review
  const score = ratings?.kind === 'one' && ratings.rating !== null ? ratingColour(ratings.rating) : c.best
  const accent = dropped ? TONES[currentTheme()].dropped : score
  text(
    ctx,
    spaced(label),
    left,
    top + 12,
    `600 ${reviewing ? 8.5 : 7.5}px ${MONO}`,
    reviewing ? accent : c.muted,
  )

  if (!ratings) {
    text(ctx, 'Not rated yet', WIDTH / 2, middle + CARD_H / 2 + 5, `12px ${BODY}`, c.faint, 'center')
    return
  }

  if (ratings.kind === 'one') {
    const { rating, review, caption } = ratings
    if (rating !== null && !review) {
      // only a rating: one big number
      text(ctx, formatRating(rating), right, middle + CARD_H / 2 + 4, `600 44px ${MONO}`, score, 'right')
      if (caption) text(ctx, caption, left, middle + 29, `600 8.5px ${MONO}`, c.faint)
      return
    }
    // The review in the largest size that fits whole, or else cut short, set
    // in the main text colour beside a bar in the label's colour
    const column = scoreColumn(ctx, rating, caption)
    const textLeft = reviewStart(column)
    const area = { top: top + 26, height: cardH - 26 - 11 }
    const fit = fitReview(ctx, review, right - textLeft, area.height, rating !== null ? 12 : 14, 4)
    const step = fit.size + 4
    // centred in the space beside the number
    const startY = area.top + (area.height - fit.lines.length * step) / 2
    ctx.save()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(textLeft - 10.5, area.top, 2.5, area.height, 1.5)
    ctx.fill()
    ctx.restore()
    fit.lines.forEach((line, i) =>
      text(ctx, line, textLeft, startY + step * (i + 0.5), `${fit.size}px ${BODY}`, c.text),
    )
    if (rating !== null) {
      text(ctx, formatRating(rating), left, top + 46, SCORE_FONT, score)
      column.lines.forEach((line, i) =>
        text(ctx, line, left, top + 68 + 10 * i, CAPTION_FONT, c.faint),
      )
    }
    return
  }

  const { seasons } = ratings
  const count = seasons.length
  const many = count > 10
  const best = Math.max(...seasons.map(([, r]) => r))
  const worst = Math.min(...seasons.map(([, r]) => r))
  const space = many ? 3 : 7
  const inner = right - left
  const width = Math.min(40, (inner - space * (count - 1)) / count)
  const startX = left + (inner - (width * count + space * (count - 1))) / 2
  const base = middle + CARD_H - 21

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
    const showNumber = !many || rating === best || rating === worst
    if (showNumber) {
      text(ctx, formatRating(rating), x + width / 2, base - height - 6, `600 8px ${MONO}`, colour, 'center')
    }
    if (!many || i % 2 === 0) {
      text(ctx, many ? String(season) : `S${season}`, x + width / 2, base + 8, `600 7.5px ${MONO}`, c.faint, 'center')
    }
  })
}

// ---- the headline ----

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

const seasonsWord = (n) => (Number(n) === 1 ? 'season' : 'seasons')

// The small line and the big title beside the logo
function headingOf({ item, rows, isMovie, pick, season, unwatched }) {
  if (season) {
    const of = item.total_seasons ? ` of ${item.total_seasons}` : ''
    return { kicker: `Season ${pick.season_no}${of}`, title: 'Season Review' }
  }

  const total = item.total_seasons
  const allSeasons = total ? `${total} ${seasonsWord(total)}` : null
  if (unwatched) {
    const kind = isMovie ? 'Movie' : ['Series', allSeasons].filter(Boolean).join(' \u00b7 ')
    return { kicker: kind, title: 'On My List' }
  }

  // still on the first go, with nothing to say about it yet
  const nothingYet = !rows.some((r) => hasRating(r) || hasReview(r))
  const watching = nothingYet && rows.some((r) => r.watch_status === 'Ongoing')
  const title = watching ? 'Now Watching' : isMovie ? 'Movie Review' : 'Series Review'

  if (isMovie) {
    const about = pick && pick !== 'none' ? pick : (reviewChoices(rows, true).auto ?? rows[0])
    const month = monthOf(about)
    if (about?.watch_status === 'Ongoing') return { kicker: 'In progress', title }
    return { kicker: month ? `Watched ${month}` : 'Movie', title }
  }

  // "0 of 4 seasons" says little, so name the season on screen now
  if (watching) {
    const now = rows.find((r) => r.watch_status === 'Ongoing')
    const of = total ? ` of ${total}` : ''
    return { kicker: `Season ${now.season_no}${of}`, title }
  }

  // progress reads "2 / 4"
  const [done, all] = String(item.progress ?? '').split('/').map((n) => n.trim())
  const kicker = all ? `${done} of ${all} ${seasonsWord(all)}` : (allSeasons ?? 'Series')
  return { kicker, title }
}

// the column beside a poster of this height
function columnBeside(posterH) {
  const x = PAD + posterH * POSTER_SHAPE + COLUMN_GAP
  return { x, width: WIDTH - PAD - x, height: posterH }
}

// The smallest poster whose column still holds the title and every fact
function leastPoster(ctx, title, hasStatus, facts) {
  let height = POSTER_MIN
  while (height < POSTER_MAX && !planColumn(ctx, title, hasStatus, facts, columnBeside(height)).fits) {
    height += 5
  }
  return height
}

// ---- the synopsis ----

// The whole synopsis, and the poster height that leaves room for it. The poster
// shrinks first, then the type. Only a very long one loses its last sentences,
// so that it still ends on a full stop. room is what the two can share, and
// the poster never goes under smallest.
function planSynopsis(ctx, synopsis, room, smallest) {
  const string = (synopsis ?? '').replace(/\s+/g, ' ').trim()
  if (!string) return { lines: [], height: 0, posterH: Math.min(POSTER_MAX, room) }

  const tryAt = (body, size) => {
    ctx.font = `${size}px ${BODY}`
    const lines = wrap(ctx, body, WIDTH - PAD * 2, Infinity)
    const step = size + 4.5
    const height = lines.length * step
    return { lines, size, step, height, posterH: Math.min(POSTER_MAX, room - height) }
  }

  const comfy = Math.max(POSTER_COMFY, smallest)
  for (const [size, least] of [
    [9.5, comfy],
    [9, comfy],
    [8.5, comfy],
    [9, smallest],
    [8.5, smallest],
    [8, smallest],
    [7.5, smallest],
  ]) {
    const plan = tryAt(string, size)
    if (plan.posterH >= least) return plan
  }

  // from here on something is left out, which the caller is told
  const sentences = string.split(/(?<=[.!?])\s+/)
  while (sentences.length > 1) {
    sentences.pop()
    const plan = tryAt(sentences.join(' '), 8)
    if (plan.posterH >= smallest) return { ...plan, cut: true }
  }
  // one enormous sentence: cut it short
  const plan = tryAt(sentences[0], 8)
  const max = Math.floor((room - smallest) / plan.step)
  ctx.font = `8px ${BODY}`
  const lines = wrap(ctx, sentences[0], WIDTH - PAD * 2, max)
  return { ...plan, lines, height: lines.length * plan.step, posterH: smallest, cut: true }
}

// ---- the picture ----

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

async function draw({ item, rows, isMovie, pick, season }, shape) {
  const [posterImage] = await Promise.all([
    // drawn 399px wide, so the usual 342px copy would look soft
    loadPoster(item.poster_path, 'w500'),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(shape.height + shape.inset * 2)
  ctx.translate(0, shape.inset)

  // A season's picture shows how that watch went, not the whole show.
  // Pre-Watched reads "Pre-logged" elsewhere, so the picture skips it
  const watchStatus = season ? pick.watch_status : item.watch_status
  const unwatched = isUnwatched(item, rows ?? [], isMovie)
  const hasStatus = unwatched || (watchStatus && watchStatus !== 'Pre-Watched')
  const tone = unwatched ? 'unseen' : statusTone(watchStatus, isMovie)
  const status = hasStatus
    ? {
        label: unwatched ? 'Unwatched' : statusLabel(watchStatus, isMovie),
        colour: TONES[currentTheme()][tone],
      }
    : null
  // the logo, with what the picture is beside it
  const head = headingOf({ item, rows: rows ?? [], isMovie, pick, season, unwatched })
  const headX = PAD + LOGO + 12
  drawLogo(ctx, PAD, TOP, LOGO)
  const kicker = head.kicker.toUpperCase().split('').join('\u200a')
  const kickerColour = status ? status.colour : c.muted
  text(ctx, kicker, headX, TOP + 8, `600 10px ${MONO}`, kickerColour)
  text(ctx, head.title, headX, TOP + 30, `800 25px ${HEADING}`, c.text)

  // the ratings card says how much room it needs, the synopsis takes what it
  // needs, and the poster gets the rest
  const ratings = ratingsOf(rows ?? [], isMovie, pick, season)
  const roomBeside = (card) => shape.height - REVIEW_BOTTOM - card - POSTER_Y - GAP * 2
  const facts = factsOf(item, isMovie, season ? pick : null)
  const title = item.title ?? ''
  const smallest = leastPoster(ctx, title, !!status, facts)
  let about = planSynopsis(ctx, item.synopsis, roomBeside(cardNeed(ctx, ratings)), smallest)
  // the review can go smaller before the synopsis loses anything
  if (about.cut) {
    about = planSynopsis(ctx, item.synopsis, roomBeside(leastCard(ratings)), smallest)
  }
  const posterW = about.posterH * POSTER_SHAPE
  poster(ctx, posterImage, PAD, POSTER_Y, posterW, about.posterH)

  const column = columnBeside(about.posterH)
  const plan = planColumn(ctx, title, !!status, facts, column)
  drawColumn(ctx, c, plan, status, column)

  const synopsisTop = POSTER_Y + about.posterH + GAP
  about.lines.forEach((line, i) =>
    text(ctx, line, PAD, synopsisTop + about.step * (i + 0.5), `${about.size}px ${BODY}`, c.muted),
  )
  const cardTop = synopsisTop + (about.height ? about.height + GAP : 0)
  drawRatings(ctx, c, cardTop, ratings, shape.height)
  drawHandle(ctx, shape.height - 12)

  return canvas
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

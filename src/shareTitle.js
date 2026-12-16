// One title as a 4:5 picture (1080 x 1350): a headline (Season, Series or Movie
// Review), the poster with its facts beside it, the synopsis, and your ratings. A show with several rated seasons shows
// a bar for each, unless you asked for one season's picture. A movie, or a show with one rated season, shows its rating
// beside the review of the same watch. Nothing else from your watches goes in.
import { currentTheme } from './theme'
import { formatRating, formatRuntime, statusLabel, statusTone } from './format'
import {
  BODY, HEADING, MONO, WIDTH,
  box, drawLogo, loadAssets, newCanvas, pictureColours, sendPictures, text, wrap,
} from './shareImage'
import { fitReview } from './shareMonth'
import { loadPoster, poster } from './shareTop'

const HEIGHT = 450 // 360 x 450 at 3x
const PAD = 24
const TOP = 24
const LOGO = 44 // as on the other pictures, with a headline beside it

// The poster, and the column of facts beside it, which is exactly as tall
const POSTER_W = 133
const POSTER_H = 200
const POSTER_Y = 78
const TEXT_X = PAD + POSTER_W + 17
const TEXT_W = WIDTH - PAD - TEXT_X
const COLUMN_H = POSTER_H

const SYNOPSIS_TOP = POSTER_Y + POSTER_H + 12
const SYNOPSIS_LINE = 14.5
const SYNOPSIS_LINES = 2
const CARD_H = 90
const REVIEW_BOTTOM = PAD // a review's card reaches down to the margin
const CARD_PAD = 13
const MAX_BAR = 33 // the height of a 10.0

const LABEL_W = 54 // beside the values, when the title is long
const MIN_GAP = 4 // the least space between two facts

// Status dots, in words the canvas can use (it cannot read the page's CSS)
const TONES = {
  dark: { done: '#5fd3a5', watching: '#8ea2ff', dropped: '#fb7b7b', hold: '#ffc72c', unseen: '#a1a1aa' },
  light: { done: '#0f7a55', watching: '#4453c9', dropped: '#bd2626', hold: '#855900', unseen: '#55555e' },
}
const BAR_BEST = '#2fc4c2' // the best season, on both themes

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

function measureFacts(ctx, facts, beside) {
  ctx.font = `11px ${BODY}`
  return facts.map(([label, value]) => {
    const lines = wrap(ctx, value, beside ? TEXT_W - LABEL_W : TEXT_W, 2)
    const valueHeight = lines.length * 13
    return { label, lines, height: beside ? valueHeight : 10 + valueHeight }
  })
}

// Picks the biggest title that fits with the facts, and the even space
// between the title and each fact
function planColumn(ctx, title, hasStatus, facts) {
  const statusHeight = hasStatus ? 5 + 12 : 0
  let plan = null
  for (const [i, tryout] of TITLE_TRIES.entries()) {
    const isLast = i === TITLE_TRIES.length - 1
    ctx.font = `800 ${tryout.size}px ${HEADING}`
    const all = wrap(ctx, title, TEXT_W, Infinity)
    // the last size cuts the title instead of failing
    const lines = isLast ? wrap(ctx, title, TEXT_W, tryout.lines) : all
    // wrap cuts a word wider than the column, so check the words themselves
    const wordsFit = title.split(' ').every((w) => ctx.measureText(w).width <= TEXT_W)
    const lineHeight = Math.round(tryout.size * 1.08)
    const rows = measureFacts(ctx, facts, tryout.beside)
    const used =
      lines.length * lineHeight + statusHeight + rows.reduce((sum, r) => sum + r.height, 0)
    const gap = rows.length > 0 ? (COLUMN_H - used) / rows.length : 0
    plan = { ...tryout, lines, lineHeight, rows, gap: Math.max(2, gap) }
    if (wordsFit && lines.length <= tryout.lines && gap >= MIN_GAP) break
  }
  return plan
}

function drawColumn(ctx, c, plan, status) {
  let y = POSTER_Y
  plan.lines.forEach((line, i) => {
    text(ctx, line, TEXT_X, y + plan.lineHeight * (i + 0.5), `800 ${plan.size}px ${HEADING}`, c.text)
  })
  y += plan.lines.length * plan.lineHeight

  if (status) {
    y += 5
    ctx.fillStyle = status.colour
    ctx.beginPath()
    ctx.arc(TEXT_X + 2.5, y + 6, 2.5, 0, Math.PI * 2)
    ctx.fill()
    text(ctx, status.label, TEXT_X + 9, y + 6, `10px ${BODY}`, status.colour)
    y += 12
  }

  for (const row of plan.rows) {
    y += plan.gap
    const labelFont = `600 7px ${MONO}`
    if (plan.beside) {
      text(ctx, spaced(row.label), TEXT_X, y + 6.5, labelFont, c.faint)
      row.lines.forEach((line, i) =>
        text(ctx, line, TEXT_X + LABEL_W, y + 13 * i + 6.5, `11px ${BODY}`, c.text),
      )
    } else {
      text(ctx, spaced(row.label), TEXT_X, y + 4, labelFont, c.faint)
      row.lines.forEach((line, i) =>
        text(ctx, line, TEXT_X, y + 10 + 13 * i + 6.5, `11px ${BODY}`, c.text),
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

const RATING_COLUMN = 98 // the width of the number, when a review sits beside it

function drawRatings(ctx, c, top, ratings) {
  // A review gets the card's full depth and the biggest type that fits, since
  // it is the part people read
  const reviewing = ratings?.kind === 'one' && !!ratings.review
  const cardH = reviewing ? HEIGHT - REVIEW_BOTTOM - top : CARD_H
  box(ctx, PAD, top, WIDTH - PAD * 2, cardH, c.card, 9)
  const left = PAD + CARD_PAD
  const right = WIDTH - PAD - CARD_PAD
  const label = ratings?.label ?? 'MY RATING'
  const dropped = label === 'WHY I DROPPED IT'
  const accent = dropped ? TONES[currentTheme()].dropped : c.best
  text(
    ctx,
    spaced(label),
    left,
    top + 12,
    `600 ${reviewing ? 8.5 : 7.5}px ${MONO}`,
    reviewing ? accent : c.muted,
  )

  if (!ratings) {
    text(ctx, 'Not rated yet', WIDTH / 2, top + CARD_H / 2 + 5, `12px ${BODY}`, c.faint, 'center')
    return
  }

  if (ratings.kind === 'one') {
    const { rating, review, caption } = ratings
    if (rating !== null && !review) {
      // only a rating: one big number
      text(ctx, formatRating(rating), right, top + CARD_H / 2 + 4, `600 44px ${MONO}`, c.best, 'right')
      if (caption) text(ctx, caption, left, top + 29, `600 8.5px ${MONO}`, c.faint)
      return
    }
    // The review in the largest size that fits whole, or else cut short, set
    // in the main text colour beside a bar in the label's colour
    const reviewLeft = rating !== null ? left + RATING_COLUMN + 14 : left
    const barWidth = 2.5
    const textLeft = reviewLeft + barWidth + 8
    const area = { top: top + 26, height: cardH - 26 - 11 }
    const fit = fitReview(ctx, review, right - textLeft, area.height, rating !== null ? 12 : 14, 4)
    const step = fit.size + 4
    // centred in the space beside the number
    const startY = area.top + (area.height - fit.lines.length * step) / 2
    ctx.save()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(reviewLeft, area.top, barWidth, area.height, 1.5)
    ctx.fill()
    ctx.restore()
    fit.lines.forEach((line, i) =>
      text(ctx, line, textLeft, startY + step * (i + 0.5), `${fit.size}px ${BODY}`, c.text),
    )
    if (rating !== null) {
      text(ctx, formatRating(rating), left, top + 48, `600 38px ${MONO}`, c.best)
      if (caption) text(ctx, caption, left, top + 76, `600 8px ${MONO}`, c.faint)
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
  const base = top + CARD_H - 21

  seasons.forEach(([season, rating], i) => {
    const x = startX + i * (width + space)
    const height = Math.max(2, (rating / 10) * MAX_BAR)
    const isBest = rating === best
    ctx.save()
    ctx.fillStyle = isBest ? BAR_BEST : c.emptyBar
    ctx.beginPath()
    ctx.roundRect(x, base - height, width, height, [3, 3, 0, 0])
    ctx.fill()
    ctx.restore()

    // With many seasons only the best and the worst show a number, and every
    // second season shows its label
    const showNumber = !many || isBest || rating === worst
    if (showNumber) {
      const colour = isBest ? c.best : many ? c.worst : c.muted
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

async function draw({ item, rows, isMovie, pick, season }) {
  const [posterImage] = await Promise.all([
    // drawn 399px wide, so the usual 342px copy would look soft
    loadPoster(item.poster_path, 'w500'),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(HEIGHT)

  poster(ctx, posterImage, PAD, POSTER_Y, POSTER_W, POSTER_H)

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

  const facts = factsOf(item, isMovie, season ? pick : null)
  const plan = planColumn(ctx, item.title ?? '', !!status, facts)
  drawColumn(ctx, c, plan, status)

  // The synopsis, cut to three lines. The ratings card stays put whatever its
  // length, so every picture lines up the same.
  const cardTop = SYNOPSIS_TOP + SYNOPSIS_LINES * SYNOPSIS_LINE + 12
  if (item.synopsis) {
    ctx.font = `9.5px ${BODY}`
    const lines = wrap(ctx, item.synopsis.replace(/\s+/g, ' ').trim(), WIDTH - PAD * 2, SYNOPSIS_LINES)
    lines.forEach((line, i) =>
      text(ctx, line, PAD, SYNOPSIS_TOP + SYNOPSIS_LINE * (i + 0.5), `9.5px ${BODY}`, c.muted),
    )
  }

  drawRatings(ctx, c, cardTop, ratingsOf(rows ?? [], isMovie, pick, season))

  return canvas
}

// Each pick makes one picture. A pick is left out (undefined) to let the
// picture choose, or is one of your watches, or 'none' for the rating without
// a review. season: true makes a watch's picture about its season.
// Returns 'shared', 'cancelled' or 'saved'
export async function shareTitles({ item, rows, isMovie }, picks) {
  const name = slug(item.title) || 'title'
  const used = new Map() // two watches of a season need two file names
  const pictures = []
  for (const { pick, season } of picks) {
    const base = season ? `cinepipe-${name}-s${pick.season_no}` : `cinepipe-${name}`
    const count = (used.get(base) ?? 0) + 1
    used.set(base, count)
    pictures.push({
      canvas: await draw({ item, rows, isMovie, pick, season }),
      fileName: count > 1 ? `${base}-${count}.png` : `${base}.png`,
    })
  }
  return sendPictures(pictures)
}

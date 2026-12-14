// Draws one title as a tall picture to post: the poster, the title, the year,
// the genres and your rating (one bar per season for a series). Your latest
// review is added only if you ask for it. It is 360 x 640, saved at 3x.

import {
  BODY, HEADING, HEIGHT, MONO, WIDTH,
  box, drawLogo, loadFonts, newCanvas, pictureColours, sendPicture, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { formatRating } from './format'

const PAD = 18
const INNER = WIDTH - PAD * 2
const MIDDLE = WIDTH / 2
const TOP = 80 // everything under the logo sits between TOP and BOTTOM
const BOTTOM = HEIGHT - 40
const GAP = 14
const POSTER_MAX = 300
const POSTER_MIN = 150
const REVIEW_SIZE = 12.5
const REVIEW_MIN = 9.5
const YELLOW = '#ffc72c'

// Rows arrive newest first. A movie gives its newest review. A series gives
// the review of the latest season that has one.
export function latestReview(rows, isMovie) {
  const reviewed = rows.filter((r) => r.review)
  if (reviewed.length === 0) return null
  if (isMovie) return { text: reviewed[0].review, season: null }
  const season = Math.max(...reviewed.map((r) => r.season_no))
  return { text: reviewed.find((r) => r.season_no === season).review, season }
}

// the newest rating of each season, in season order
function seasonRatings(rows) {
  const bySeason = new Map()
  for (const r of rows) {
    if (r.rating !== null && !bySeason.has(r.season_no)) {
      bySeason.set(r.season_no, Number(r.rating))
    }
  }
  return [...bySeason].sort(([a], [b]) => a - b)
}

// Each part of the picture is a block: how tall it is, and how to draw it
// from a given height down.

function linesBlock(ctx, string, { font, colour, height, max }) {
  ctx.font = font
  const lines = wrap(ctx, string, INNER, max)
  return {
    height: lines.length * height,
    draw: (y) =>
      lines.forEach((line, i) =>
        text(ctx, line, MIDDLE, y + height * (i + 0.5), font, colour, 'center'),
      ),
  }
}

function movieRatingBlock(ctx, c, rows) {
  const rated = rows.find((r) => r.rating !== null)
  if (!rated) return null
  const verdict = rated.score_verdict
  return {
    height: verdict ? 56 : 40,
    draw: (y) => {
      text(ctx, formatRating(rated.rating), MIDDLE, y + 20, `700 36px ${MONO}`, c.best, 'center')
      if (verdict) text(ctx, verdict, MIDDLE, y + 48, `600 13px ${HEADING}`, c.muted, 'center')
    },
  }
}

function seasonBlock(ctx, c, rows) {
  const seasons = seasonRatings(rows)
  if (seasons.length === 0) return null
  const best = Math.max(...seasons.map(([, rating]) => rating))
  // long shows fit more, narrower bars in each row
  const dense = seasons.length > 24
  const perRow = dense ? 16 : 12
  const labelSize = dense ? 7.5 : 9
  const lineCount = Math.ceil(seasons.length / perRow)
  // many seasons take two or more rows of shorter bars
  const tallest = lineCount === 1 ? 50 : lineCount === 2 ? 34 : 20
  const lineHeight = tallest + 30
  const column = Math.min(38, INNER / Math.min(seasons.length, perRow))

  return {
    height: lineCount * lineHeight + (lineCount - 1) * 6,
    draw: (y) => {
      seasons.forEach(([season, rating], i) => {
        const line = Math.floor(i / perRow)
        const inLine = Math.min(perRow, seasons.length - line * perRow)
        const x = MIDDLE - (inLine * column) / 2 + (i % perRow) * column + column / 2
        const floor = y + line * (lineHeight + 6) + 14 + tallest
        const h = (rating / 10) * tallest
        const isBest = rating === best
        text(ctx, formatRating(rating), x, floor - h - 7, `600 ${labelSize}px ${MONO}`, isBest ? c.best : c.text, 'center')
        box(ctx, x - column / 2 + 2, floor - h, column - 4, h, isBest ? YELLOW : c.emptyBar, [3, 3, 0, 0])
        text(ctx, `S${season}`, x, floor + 9, `${labelSize}px ${MONO}`, c.muted, 'center')
      })
    },
  }
}

// The review in a card. It is shown whole if it can be: the text shrinks a
// little first, and only then is it cut short. `room` is the height it may use.
function reviewBlock(ctx, c, review, room) {
  const string = review.text.replace(/\s+/g, ' ').trim()
  const label = review.season === null ? null : `SEASON ${review.season}`
  const extra = 24 + (label ? 16 : 0) // padding, and the season line
  const width = INNER - 28

  let size = REVIEW_SIZE
  let lines
  const fill = (max) => {
    ctx.font = `${size}px ${BODY}`
    lines = wrap(ctx, string, width, max)
  }
  const tall = () => lines.length * (size + 4) + extra
  fill(Infinity)
  while (tall() > room && size > REVIEW_MIN) {
    size -= 0.5
    fill(Infinity)
  }
  if (tall() > room) fill(Math.max(1, Math.floor((room - extra) / (size + 4))))

  return {
    height: tall(),
    draw: (y) => {
      box(ctx, PAD, y, INNER, tall(), c.card, 10)
      let top = y + 12
      if (label) {
        text(ctx, label, PAD + 14, top + 5, `600 9px ${MONO}`, c.faint)
        top += 16
      }
      lines.forEach((line, i) =>
        text(ctx, line, PAD + 14, top + (size + 4) * (i + 0.5), `${size}px ${BODY}`, c.muted),
      )
    },
  }
}

async function draw({ item, rows, isMovie, withReview }) {
  const [img] = await Promise.all([
    // a bigger file than the lists use, because the poster is large here
    loadPoster(item.poster_path, 'w780'),
    // the big rating uses a size that loadFonts does not ask for
    loadFonts()
      .then(() => document.fonts.load(`700 36px ${MONO}`))
      .catch(() => {}),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas()

  drawLogo(ctx, PAD, 30, 34)
  text(ctx, 'CinePipe', PAD + 44, 48, `800 20px ${HEADING}`, c.text)

  // a title too long for two lines is written smaller
  ctx.font = `800 24px ${HEADING}`
  const long = wrap(ctx, item.title, INNER, Infinity).length > 2
  const about = [
    linesBlock(ctx, item.title, {
      font: `800 ${long ? 20 : 24}px ${HEADING}`,
      colour: c.text,
      height: long ? 25 : 29,
      max: 3,
    }),
  ]
  if (item.year_released) {
    about.push(linesBlock(ctx, String(item.year_released), {
      font: `600 12px ${MONO}`, colour: c.faint, height: 18, max: 1,
    }))
  }
  if (item.genres?.length > 0) {
    about.push(linesBlock(ctx, item.genres.join(', '), {
      font: `13px ${BODY}`, colour: c.muted, height: 18, max: 2,
    }))
  }
  const aboutHeight = about.reduce((sum, b) => sum + b.height, 0)

  const rating = isMovie ? movieRatingBlock(ctx, c, rows) : seasonBlock(ctx, c, rows)

  // what is left for the poster and the review
  const room =
    BOTTOM - TOP - aboutHeight - GAP - (rating ? rating.height + GAP : 0)
  const found = withReview ? latestReview(rows, isMovie) : null
  // with a lot above it, the review still gets a few lines and the poster gives way
  const review = found
    ? reviewBlock(ctx, c, found, Math.max(84, room - POSTER_MIN - GAP))
    : null

  // the poster takes what room there is, up to its full size
  const posterH = Math.min(
    POSTER_MAX,
    Math.max(POSTER_MIN * 0.5, room - (review ? review.height + GAP : 0)),
  )
  const posterW = posterH / 1.5

  const total =
    posterH + GAP + aboutHeight +
    (rating ? GAP + rating.height : 0) +
    (review ? GAP + review.height : 0)
  let y = TOP + Math.max(0, (BOTTOM - TOP - total) / 2)

  poster(ctx, img, MIDDLE - posterW / 2, y, posterW, posterH)
  y += posterH + GAP
  for (const block of about) {
    block.draw(y)
    y += block.height
  }
  for (const block of [rating, review]) {
    if (!block) continue
    y += GAP
    block.draw(y)
    y += block.height
  }

  text(ctx, 'Posters from TMDB', WIDTH - PAD, HEIGHT - 28, `8px ${BODY}`, c.faint, 'right')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareTitle(details) {
  // only letters and numbers in the file name
  const name = details.item.title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  return sendPicture(await draw(details), `cinepipe-${name || 'title'}.png`)
}

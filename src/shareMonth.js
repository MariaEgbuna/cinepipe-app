// One month as a picture. More than four titles make a wall of posters;
// four or fewer get a bigger row each, with the reviews.
import {
  BODY, HEADING, HEIGHT, MONO, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, sendPicture, text, wrap, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { formatRating } from './format'
import { ratingColour, seasonList } from './topRated'

const PAD = 20
const TOP = 32
const INNER = WIDTH - PAD * 2
const BODY_TOP = TOP + 60 // below the logo and month
const BODY_BOTTOM = HEIGHT - 42 // above the TMDB line

const LIST_MAX = 4 // this many titles or fewer are listed with reviews
const WALL_MAX = 20 // tiles in the wall, the last one "+N more" if needed
const GAP = 7
const ROW_GAP = 6
const RATING_H = 17 // the rating under each poster

// the heading of the card under the wall
const BEST = { all: 'HIGHEST RATED', movie: 'HIGHEST RATED MOVIE', series: 'HIGHEST RATED SEASON' }

// said under the month when the picture leaves some watches out
const ONLY = { first: 'first watches only', rewatch: 'rewatches only' }

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
const tidy = (review) => review?.replace(/\s+/g, ' ').trim()

// The review in the largest size that fits whole, or else cut short
export function fitReview(ctx, review, width, height, largest = 10, gap = 3) {
  let size = largest
  for (;;) {
    ctx.font = `${size}px ${BODY}`
    const max = Math.max(1, Math.floor(height / (size + gap)))
    const all = wrap(ctx, review, width, Infinity)
    if (all.length <= max || size <= 7) {
      return { size, lines: all.length <= max ? all : wrap(ctx, review, width, max) }
    }
    size -= 0.5
  }
}

function header(ctx, label, dump, show) {
  const c = pictureColours()
  drawLogo(ctx, PAD, TOP, 44)
  text(ctx, label, PAD + 56, TOP + 13, `800 24px ${HEADING}`, c.text)
  const facts = [
    dump.hours ? `${dump.hours}h` : null,
    dump.movies ? count(dump.movies, 'movie', 'movies') : null,
    dump.series ? count(dump.series, 'series', 'series') : null,
    ONLY[show],
  ].filter(Boolean)
  text(ctx, facts.join(' · '), PAD + 56, TOP + 35, `12px ${BODY}`, c.muted)
}

// The season numbers on a poster: dark on white, so they are hard to miss.
// The thin dark edge keeps the label apart from a pale poster.
function seasonTag(ctx, string, x, y, maxWidth) {
  ctx.font = `700 11px ${BODY}`
  const label = fit(ctx, string, maxWidth - 10)
  const w = ctx.measureText(label).width + 10
  box(ctx, x, y, w, 17, '#ffffff', 4)
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  text(ctx, label, x + 5, y + 9, `700 11px ${BODY}`, '#111111')
}

// A white circular arrow on the brand green, so a rewatch is hard to miss.
// x and y are the middle of the mark.
function rewatchMark(ctx, x, y, r = 9) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / 9, r / 9)
  ctx.beginPath()
  ctx.arc(0, 0, 9, 0, Math.PI * 2)
  ctx.fillStyle = '#018b8a'
  ctx.fill()
  // a white edge keeps it clear on green posters
  ctx.lineWidth = 1.2
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  // the arrow: most of a ring, with a head where it ends
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 0, 4.4, 0, Math.PI * 1.6)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0.4, -6.6)
  ctx.lineTo(4.4, -4)
  ctx.lineTo(0.4, -1.6)
  ctx.closePath()
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
}

function marks(ctx, item, x, y, w, h) {
  if (item.rewatch) rewatchMark(ctx, x + w - 12, y + 12)
  if (item.seasons.length) seasonTag(ctx, seasonList(item.seasons), x + 3, y + h - 20, w - 6)
}

// The best title of the month under the wall. Its height follows the review.
function bestCard(ctx, item) {
  const textX = PAD + 10 + 48 + 10
  const width = WIDTH - PAD - 10 - textX
  ctx.font = `700 13px ${HEADING}`
  const ratingSpace = 36
  // "S4" stays in full; a long name is what gets shortened
  const season = item.season === null ? '' : ` · S${item.season}`
  const seasonSpace = ctx.measureText(season).width
  const name = fit(ctx, item.name, width - ratingSpace - seasonSpace) + season
  const review = tidy(item.review)
  const fitted = review ? fitReview(ctx, review, width, 92, 9.5) : null
  const textHeight = 32 + (fitted ? fitted.lines.length * (fitted.size + 3) + 3 : 0)
  return { textX, name, fitted, textHeight, height: Math.max(72, textHeight) + 18 }
}

function drawBest(ctx, item, img, card, y, heading) {
  const c = pictureColours()
  box(ctx, PAD, y, INNER, card.height, c.card, 9)
  const middle = y + card.height / 2
  poster(ctx, img, PAD + 10, middle - 36, 48, 72)
  if (item.rewatch) rewatchMark(ctx, PAD + 10 + 48 - 8, middle - 28, 6.5)
  let top = middle - card.textHeight / 2
  text(ctx, heading, card.textX, top + 6, `600 9px ${MONO}`, c.best)
  text(ctx, card.name, card.textX, top + 23, `700 13px ${HEADING}`, c.text)
  ctx.font = `700 13px ${HEADING}`
  const after = card.textX + ctx.measureText(card.name).width + 7
  text(ctx, formatRating(item.rating), after, top + 23, `700 11px ${MONO}`, ratingColour(item.rating))
  top += 35
  card.fitted?.lines.forEach((line) => {
    const step = card.fitted.size + 3
    text(ctx, line, card.textX, top + step / 2, `${card.fitted.size}px ${BODY}`, c.muted)
    top += step
  })
}

// The poster size that fills the space best, for this many tiles
function wallLayout(tiles, height) {
  let best = { width: 0 }
  for (let cols = 3; cols <= 5; cols += 1) {
    const rows = Math.ceil(tiles / cols)
    const byWidth = (INNER - GAP * (cols - 1)) / cols
    const byHeight = ((height - ROW_GAP * (rows - 1)) / rows - RATING_H) / 1.5
    const width = Math.min(byWidth, byHeight)
    if (width > best.width) best = { width, cols, rows }
  }
  return best
}

function drawWall(ctx, dump, posters, bestPoster, type) {
  const c = pictureColours()
  const { items } = dump
  const shown = items.length > WALL_MAX ? items.slice(0, WALL_MAX - 1) : items
  const more = items.length - shown.length

  const { best } = dump
  const card = best && bestCard(ctx, best)
  const bottom = card ? BODY_BOTTOM - card.height - 10 : BODY_BOTTOM
  const { width, cols, rows } = wallLayout(shown.length + (more ? 1 : 0), bottom - BODY_TOP)

  const posterH = width * 1.5
  const cellH = posterH + RATING_H
  const left = (WIDTH - cols * width - (cols - 1) * GAP) / 2
  // any spare height is shared above and below the wall
  const startY = BODY_TOP + (bottom - BODY_TOP - rows * cellH - (rows - 1) * ROW_GAP) / 2
  const at = (i) => [
    left + (i % cols) * (width + GAP),
    startY + Math.floor(i / cols) * (cellH + ROW_GAP),
  ]

  shown.forEach((item, i) => {
    const [x, y] = at(i)
    poster(ctx, posters[i], x, y, width, posterH)
    marks(ctx, item, x, y, width, posterH)
    const rated = item.rating !== null
    text(
      ctx, rated ? formatRating(item.rating) : '-', x + width / 2, y + posterH + 9,
      `600 10px ${MONO}`, rated ? ratingColour(item.rating) : c.faint, 'center',
    )
  })

  if (more) {
    const [x, y] = at(shown.length)
    box(ctx, x, y, width, posterH, c.card)
    text(ctx, `+${more}`, x + width / 2, y + posterH / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
    text(ctx, 'more', x + width / 2, y + posterH / 2 + 9, `11px ${BODY}`, c.muted, 'center')
  }

  if (card) drawBest(ctx, best, bestPoster, card, BODY_BOTTOM - card.height, BEST[type])
}

function drawList(ctx, dump, posters) {
  const c = pictureColours()
  const { items } = dump
  const posterW = items.length <= 2 ? 100 : 76
  const posterH = posterW * 1.5
  const rowH = Math.min((BODY_BOTTOM - BODY_TOP) / items.length, posterH + 60)
  const startY = BODY_TOP + (BODY_BOTTOM - BODY_TOP - rowH * items.length) / 2
  const textX = PAD + posterW + 12
  const width = WIDTH - PAD - textX

  items.forEach((item, i) => {
    const middle = startY + rowH * i + rowH / 2
    poster(ctx, posters[i], PAD, middle - posterH / 2, posterW, posterH)
    if (item.rewatch) rewatchMark(ctx, PAD + posterW - 12, middle - posterH / 2 + 12)

    ctx.font = `700 14px ${HEADING}`
    const name = wrap(ctx, item.name, width - 40, 2)
    const kind = item.type === 'movie' ? 'Movie' : seasonList(item.seasons)
    const used = name.length * 17 + 16
    const review = tidy(item.review)
    const fitted = review ? fitReview(ctx, review, width, rowH - 12 - used) : null
    const height = used + (fitted ? fitted.lines.length * (fitted.size + 3) + 3 : 0)

    let y = middle - height / 2
    if (item.rating !== null) {
      text(ctx, formatRating(item.rating), WIDTH - PAD, y + 9, `700 14px ${MONO}`, ratingColour(item.rating), 'right')
    }
    name.forEach((line) => {
      text(ctx, line, textX, y + 8.5, `700 14px ${HEADING}`, c.text)
      y += 17
    })
    text(ctx, kind, textX, y + 7, `10px ${BODY}`, c.faint)
    y += 19
    fitted?.lines.forEach((line) => {
      const step = fitted.size + 3
      text(ctx, line, textX, y + step / 2, `${fitted.size}px ${BODY}`, c.muted)
      y += step
    })
  })
}

async function draw(label, dump, type, show) {
  const [posters, bestPoster] = await Promise.all([
    Promise.all(dump.items.slice(0, WALL_MAX).map((item) => loadPoster(item.poster))),
    // the best of the month may not be among the posters on the wall
    loadPoster(dump.best?.poster),
    // text must be measured in its own font
    loadAssets()
      .then(() => document.fonts.load(`700 13px ${HEADING}`))
      .catch(() => {}),
  ])
  const { canvas, ctx } = newCanvas()
  header(ctx, label, dump, show)
  if (dump.items.length > LIST_MAX) drawWall(ctx, dump, posters, bestPoster, type)
  else drawList(ctx, dump, posters)
  if (dump.dropped) {
    text(ctx, `Dropped: ${dump.dropped}`, PAD, HEIGHT - 28, `600 10px ${MONO}`, pictureColours().muted)
  }
  drawHandle(ctx, HEIGHT - 28)
  return canvas
}

// label is the month, "March 2026". type is all, movie or series. Returns 'shared', 'cancelled' or 'saved'
export async function shareMonth({ fileName, label, type, show, dump }) {
  return sendPicture(await draw(label, dump, type, show), fileName)
}

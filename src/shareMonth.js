// One month as a picture, in two sizes. More than four titles make a wall of
// posters; four or fewer get a bigger row each, with the reviews.
import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  cardBox, drawFooter, fit, loadAssets, newCanvas, pictureColours, text, wrap,
} from './shareImage'
import { ROWS, loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { formatRating } from './format'
import { ratingColour, seasonRanges } from './topRated'

const PAD = 20
const INNER = WIDTH - PAD * 2

const LIST_MAX = 4 // this many titles or fewer are listed with reviews
// tiles in the wall in each size, the last one "+N more" if needed
const WALL_MAX = { post: 10, pin: 15 }
const GAP = 7
const ROW_GAP = 6
const RATING_H = 17 // the rating under each poster
const SEASONS_H = 11 // and the season numbers under that, if the month has series


const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
const tidy = (review) => review?.replace(/\s+/g, ' ').trim()

// The review in the largest size that fits whole, or else cut short
function fitReview(ctx, review, width, height, largest, smallest, gap = 3) {
  let size = largest
  for (;;) {
    ctx.font = `${size}px ${BODY}`
    const max = Math.max(1, Math.floor(height / (size + gap)))
    const all = wrap(ctx, review, width, Infinity)
    if (all.length <= max || size <= smallest) {
      return { size, lines: all.length <= max ? all : wrap(ctx, review, width, max) }
    }
    size -= 0.5
  }
}

function header(ctx, label, dump, top, post) {
  const c = pictureColours()
  text(ctx, label, WIDTH / 2, top + (post ? 12 : 15), `26px ${TITLE_SERIF}`, c.text, 'center')
  const facts = [
    dump.hours ? `${dump.hours}h` : null,
    dump.movies ? count(dump.movies, 'movie', 'movies') : null,
    dump.series ? count(dump.series, 'series', 'series') : null,
  ].filter(Boolean)
  text(ctx, facts.join(' · '), WIDTH / 2, top + (post ? 36 : 41), `500 ${post ? 12.5 : 11}px ${BODY}`, c.muted, 'center')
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


// The poster size that fills the space best, for this many tiles
function wallLayout(tiles, height, gap, rowGap, below) {
  let best = { width: 0 }
  for (let cols = 3; cols <= 5; cols += 1) {
    const rows = Math.ceil(tiles / cols)
    const byWidth = (INNER - gap * (cols - 1)) / cols
    const byHeight = ((height - rowGap * (rows - 1)) / rows - below) / 1.5
    const width = Math.min(byWidth, byHeight)
    if (width > best.width) best = { width, cols, rows }
  }
  return best
}

// The posters across the wall: a Post has set rows, a Pin takes whatever fills it
function wallRows(tiles, height, size, gap, rowGap, below) {
  if (size.id !== 'post') {
    const { width, cols, rows } = wallLayout(tiles, height, gap, rowGap, below)
    const counts = Array.from({ length: rows }, (_, i) => Math.min(cols, tiles - i * cols))
    return { width, counts }
  }
  const counts = ROWS[tiles]
  const across = Math.max(...counts)
  const width = Math.min(
    (INNER - gap * (across - 1)) / across,
    ((height - rowGap * (counts.length - 1)) / counts.length - below) / 1.5,
  )
  return { width, counts }
}

function drawWall(ctx, dump, posters, size, space) {
  const c = pictureColours()
  const { items } = dump
  const max = WALL_MAX[size.id]
  const shown = items.length > max ? items.slice(0, max - 1) : items
  const more = items.length - shown.length

  const post = size.id === 'post'
  const ratingH = post ? 15 : RATING_H
  const seasonsH = post ? 11 : SEASONS_H
  // a little more room around the posters when seasons are listed under them
  const series = shown.some((item) => item.seasons.length)
  const gap = series ? GAP + 1 : GAP
  const rowGap = series && !post ? ROW_GAP + 2 : ROW_GAP
  const below = series ? ratingH + seasonsH : ratingH
  const tiles = shown.length + (more ? 1 : 0)
  const height = space.bottom - space.top
  const { width, counts } = wallRows(tiles, height, size, gap, rowGap, below)

  const posterH = width * 1.5
  const cellH = posterH + below
  // any spare height is shared above and below the wall
  const startY = space.top + (height - counts.length * cellH - (counts.length - 1) * rowGap) / 2
  const places = counts.flatMap((count, row) => {
    // a Post centres each row; a Pin keeps a short last row to the left
    const full = post ? count : Math.max(...counts)
    const left = (WIDTH - full * width - (full - 1) * gap) / 2
    return Array.from({ length: count }, (_, i) => [left + i * (width + gap), startY + row * (cellH + rowGap)])
  })

  shown.forEach((item, i) => {
    const [x, y] = places[i]
    poster(ctx, posters[i], x, y, width, posterH)
    if (item.rewatch) rewatchMark(ctx, x + width - 12, y + 12)
    const rated = item.rating !== null
    text(
      ctx, rated ? formatRating(item.rating) : '-', x + width / 2, y + posterH + 9,
      `600 ${post ? 12 : 10}px ${MONO}`, rated ? ratingColour(item.rating) : c.faint, 'center',
    )
    if (item.seasons.length) {
      const font = `600 ${post ? 10 : 9}px ${MONO}`
      ctx.font = font
      const list = fit(ctx, seasonRanges(item.seasons), width + gap - 2)
      text(ctx, list, x + width / 2, y + posterH + (post ? 20 : 21), font, c.muted, 'center')
    }
  })

  if (more) {
    const [x, y] = places[shown.length]
    cardBox(ctx, x, y, width, posterH)
    text(ctx, `+${more}`, x + width / 2, y + posterH / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
    text(ctx, 'more', x + width / 2, y + posterH / 2 + 9, `11px ${BODY}`, c.muted, 'center')
  }
}

function drawList(ctx, dump, posters, size, space) {
  const post = size.id === 'post'
  const c = pictureColours()
  const { items } = dump
  const height = space.bottom - space.top
  const largest = items.length <= 2 ? 100 : 76
  const rowH = Math.min(height / items.length, largest * 1.5 + 60)
  // four titles on a short picture need smaller posters
  const posterW = Math.min(largest, (rowH - 10) / 1.5)
  const posterH = posterW * 1.5
  const startY = space.top + (height - rowH * items.length) / 2
  const textX = PAD + posterW + 12
  const width = WIDTH - PAD - textX

  items.forEach((item, i) => {
    const middle = startY + rowH * i + rowH / 2
    poster(ctx, posters[i], PAD, middle - posterH / 2, posterW, posterH)
    if (item.rewatch) rewatchMark(ctx, PAD + posterW - 12, middle - posterH / 2 + 12)

    ctx.font = `${post ? 17 : 16}px ${TITLE_SERIF}`
    const name = wrap(ctx, item.name, width - 40, 2)
    const kind = item.type === 'movie' ? 'Movie' : seasonRanges(item.seasons)
    const used = name.length * 17 + 16
    const review = tidy(item.review)
    const fitted = review ? fitReview(ctx, review, width, rowH - 12 - used, post ? 12.5 : 10, post ? 9 : 7) : null
    const height = used + (fitted ? fitted.lines.length * (fitted.size + 3) + 3 : 0)

    let y = middle - height / 2
    if (item.rating !== null) {
      text(ctx, formatRating(item.rating), WIDTH - PAD, y + 9, `700 14px ${MONO}`, ratingColour(item.rating), 'right')
    }
    name.forEach((line) => {
      text(ctx, line, textX, y + 8.5, `${post ? 17 : 16}px ${TITLE_SERIF}`, c.text)
      y += 17
    })
    text(ctx, kind, textX, y + 7, `${post ? 11 : 10}px ${BODY}`, c.faint)
    y += 19
    fitted?.lines.forEach((line) => {
      const step = fitted.size + 3
      text(ctx, line, textX, y + step / 2, `${fitted.size}px ${BODY}`, c.muted)
      y += step
    })
  })
}

async function draw(label, dump, type, size) {
  const [posters] = await Promise.all([
    Promise.all(dump.items.slice(0, WALL_MAX[size.id]).map((item) => loadPoster(item.poster))),
    // text must be measured in its own font
    loadAssets()
      .then(() => document.fonts.load(`700 13px ${HEADING}`))
      .catch(() => {}),
  ])
  const { canvas, ctx } = newCanvas(size.height)
  const { top, bottom } = frame(size)
  const post = size.id === 'post'
  const space = { top: top + (post ? 52 : 60), bottom } // below the month
  header(ctx, label, dump, top, post)
  if (dump.items.length > LIST_MAX) {
    drawWall(ctx, dump, posters, size, space)
  } else {
    drawList(ctx, dump, posters, size, space)
  }
  drawFooter(ctx, size.height)
  return canvas
}

// label is the month, "March 2026". type is all, movie or series. Returns 'shared', 'cancelled' or 'saved'
export async function shareMonth({ fileName, label, type, dump }) {
  return sendSized({
    draw: (size) => draw(label, dump, type, size),
    name: () => fileName,
  })
}

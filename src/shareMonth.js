// One month as a picture, in two sizes. More than four titles make a wall of
// posters; four or fewer get a bigger row each, with the reviews.
import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  cardBox, drawFooter, fit, loadAssets, newCanvas, pictureColours, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { formatRating } from './format'
import { ratingColour, seasonRanges } from './topRated'

const PAD = 20
const INNER = WIDTH - PAD * 2

const LIST_MAX = 4 // this many titles or fewer are listed with reviews
// tiles in the wall in each size, the last one "+N more" if needed
const WALL_MAX = { post: 10, pin: 15 }
// the most height the review under the wall may take; a shorter picture
// gives it less, so the posters stay big enough to recognise
const REVIEW_H = { post: 56, pin: 72 }
const GAP = 7
const ROW_GAP = 6
const RATING_H = 17 // the rating under each poster
const SEASONS_H = 11 // and the season numbers under that, if the month has series

// the heading of the card under the wall
const BEST = { all: 'HIGHEST RATED', movie: 'HIGHEST RATED MOVIE', series: 'HIGHEST RATED SEASON' }

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
const tidy = (review) => review?.replace(/\s+/g, ' ').trim()

// The review in the largest size that fits whole, or else cut short
function fitReview(ctx, review, width, height, largest = 10, gap = 3) {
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

function header(ctx, label, dump, top) {
  const c = pictureColours()
  text(ctx, label, WIDTH / 2, top + 15, `26px ${TITLE_SERIF}`, c.text, 'center')
  const facts = [
    dump.hours ? `${dump.hours}h` : null,
    dump.movies ? count(dump.movies, 'movie', 'movies') : null,
    dump.series ? count(dump.series, 'series', 'series') : null,
  ].filter(Boolean)
  text(ctx, facts.join(' · '), WIDTH / 2, top + 41, `500 11px ${BODY}`, c.muted, 'center')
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

const NAME_STEP = 17 // from one line of the title to the next

// The title in one line, or two when it is long, with room for the rating after
// the last line. "S4" stays in full; only a name too long for two lines is cut.
function titleLines(ctx, name, season, width, ratingSpace) {
  ctx.font = `15px ${TITLE_SERIF}`
  const room = width - ratingSpace - ctx.measureText(season).width // on the last line
  if (ctx.measureText(name).width <= room) return [name + season]

  // the first line takes as many words as fit across the whole card
  const words = name.split(' ')
  let used = 1
  let first = words[0]
  while (used < words.length && ctx.measureText(`${first} ${words[used]}`).width <= width) {
    first = `${first} ${words[used]}`
    used += 1
  }
  // a name that fits across but leaves no room for the rating sends its last word down
  if (used === words.length && used > 1) {
    used -= 1
    first = words.slice(0, used).join(' ')
  }
  const rest = words.slice(used).join(' ')
  if (!rest) return [fit(ctx, first, room) + season] // one word, too long
  return [fit(ctx, first, width), fit(ctx, rest, room) + season]
}

// The best title of the month under the wall. Its height follows the title and
// the review.
function bestCard(ctx, item, reviewHeight) {
  const textX = PAD + 10 + 48 + 10
  const width = WIDTH - PAD - 10 - textX
  // the rating needs its own width and a gap, not a fixed amount
  ctx.font = `700 11px ${MONO}`
  const ratingSpace = ctx.measureText(formatRating(item.rating)).width + 7
  const season = item.season === null ? '' : ` · S${item.season}`
  const lines = titleLines(ctx, item.name, season, width, ratingSpace)
  const review = tidy(item.review)
  const fitted = review ? fitReview(ctx, review, width, reviewHeight, 9.5) : null
  const textHeight =
    32 + (lines.length - 1) * NAME_STEP + (fitted ? fitted.lines.length * (fitted.size + 3) + 3 : 0)
  return { textX, lines, fitted, textHeight, height: Math.max(72, textHeight) + 18 }
}

function drawBest(ctx, item, img, card, y, heading) {
  const c = pictureColours()
  cardBox(ctx, PAD, y, INNER, card.height, 9)
  const middle = y + card.height / 2
  poster(ctx, img, PAD + 10, middle - 36, 48, 72)
  if (item.rewatch) rewatchMark(ctx, PAD + 10 + 48 - 8, middle - 28, 6.5)
  let top = middle - card.textHeight / 2
  text(ctx, heading, card.textX, top + 6, `600 9px ${MONO}`, c.best)
  card.lines.forEach((line, i) => {
    text(ctx, line, card.textX, top + 23 + i * NAME_STEP, `15px ${TITLE_SERIF}`, c.text)
  })
  // the rating follows the last line of the title
  const last = card.lines.length - 1
  ctx.font = `15px ${TITLE_SERIF}`
  const after = card.textX + ctx.measureText(card.lines[last]).width + 7
  const ratingY = top + 23 + last * NAME_STEP
  text(ctx, formatRating(item.rating), after, ratingY, `700 11px ${MONO}`, ratingColour(item.rating))
  top += 35 + last * NAME_STEP
  card.fitted?.lines.forEach((line) => {
    const step = card.fitted.size + 3
    text(ctx, line, card.textX, top + step / 2, `${card.fitted.size}px ${BODY}`, c.muted)
    top += step
  })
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

function drawWall(ctx, dump, posters, bestPoster, type, size, space) {
  const c = pictureColours()
  const { items } = dump
  const max = WALL_MAX[size.id]
  const shown = items.length > max ? items.slice(0, max - 1) : items
  const more = items.length - shown.length

  const { best } = dump
  const card = best && bestCard(ctx, best, REVIEW_H[size.id])
  const bottom = card ? space.bottom - card.height - 10 : space.bottom
  // a little more room around the posters when seasons are listed under them
  const series = shown.some((item) => item.seasons.length)
  const gap = series ? GAP + 1 : GAP
  const rowGap = series ? ROW_GAP + 2 : ROW_GAP
  const below = series ? RATING_H + SEASONS_H : RATING_H
  const tiles = shown.length + (more ? 1 : 0)
  const { width, cols, rows } = wallLayout(tiles, bottom - space.top, gap, rowGap, below)

  const posterH = width * 1.5
  const cellH = posterH + below
  const left = (WIDTH - cols * width - (cols - 1) * gap) / 2
  // any spare height is shared above and below the wall
  const startY = space.top + (bottom - space.top - rows * cellH - (rows - 1) * rowGap) / 2
  const at = (i) => [
    left + (i % cols) * (width + gap),
    startY + Math.floor(i / cols) * (cellH + rowGap),
  ]

  shown.forEach((item, i) => {
    const [x, y] = at(i)
    poster(ctx, posters[i], x, y, width, posterH)
    if (item.rewatch) rewatchMark(ctx, x + width - 12, y + 12)
    const rated = item.rating !== null
    text(
      ctx, rated ? formatRating(item.rating) : '-', x + width / 2, y + posterH + 9,
      `600 10px ${MONO}`, rated ? ratingColour(item.rating) : c.faint, 'center',
    )
    if (item.seasons.length) {
      ctx.font = `600 9px ${MONO}`
      const list = fit(ctx, seasonRanges(item.seasons), width + gap - 2)
      text(ctx, list, x + width / 2, y + posterH + 21, `600 9px ${MONO}`, c.muted, 'center')
    }
  })

  if (more) {
    const [x, y] = at(shown.length)
    cardBox(ctx, x, y, width, posterH)
    text(ctx, `+${more}`, x + width / 2, y + posterH / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
    text(ctx, 'more', x + width / 2, y + posterH / 2 + 9, `11px ${BODY}`, c.muted, 'center')
  }

  if (card) drawBest(ctx, best, bestPoster, card, space.bottom - card.height, BEST[type])
}

function drawList(ctx, dump, posters, space) {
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

    ctx.font = `16px ${TITLE_SERIF}`
    const name = wrap(ctx, item.name, width - 40, 2)
    const kind = item.type === 'movie' ? 'Movie' : seasonRanges(item.seasons)
    // the list is best first: the top one is labelled when there are others
    const label = i === 0 && items.length > 1 && item.rating !== null ? 13 : 0
    const used = label + name.length * 17 + 16
    const review = tidy(item.review)
    const fitted = review ? fitReview(ctx, review, width, rowH - 12 - (used - label)) : null
    const height = used + (fitted ? fitted.lines.length * (fitted.size + 3) + 3 : 0)

    let y = middle - height / 2
    if (label) {
      text(ctx, 'HIGHEST RATED', textX, y + 5, `600 9px ${MONO}`, c.best)
      y += label
    }
    if (item.rating !== null) {
      text(ctx, formatRating(item.rating), WIDTH - PAD, y + 9, `700 14px ${MONO}`, ratingColour(item.rating), 'right')
    }
    name.forEach((line) => {
      text(ctx, line, textX, y + 8.5, `16px ${TITLE_SERIF}`, c.text)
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

async function draw(label, dump, type, size) {
  const [posters, bestPoster] = await Promise.all([
    Promise.all(dump.items.slice(0, WALL_MAX[size.id]).map((item) => loadPoster(item.poster))),
    // the best of the month may not be among the posters on the wall
    loadPoster(dump.best?.poster),
    // text must be measured in its own font
    loadAssets()
      .then(() => document.fonts.load(`700 13px ${HEADING}`))
      .catch(() => {}),
  ])
  const { canvas, ctx } = newCanvas(size.height)
  const { top, bottom } = frame(size)
  const space = { top: top + 60, bottom } // below the month
  header(ctx, label, dump, top)
  if (dump.items.length > LIST_MAX) {
    drawWall(ctx, dump, posters, bestPoster, type, size, space)
  } else {
    drawList(ctx, dump, posters, space)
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

// What I am watching now, as a picture: a centred heading, then one row for each,
// with the poster on the left, and the title, season and how far in I am on the right.
// With three or fewer, the rows and posters grow to fill the picture, and one on
// its own gets a large poster in the middle. It has the same two sizes as the other
// list pictures. When the rows do not fit in one picture, they carry on in the next.
import {
  BODY, TITLE_SERIF, WIDTH,
  box, cardBox, drawFooter, fit, loadAssets, newCanvas, pictureColours, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { HEADS, frame, sendSized } from './shareSizes'
import { seasonCode } from './format'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 8
// a Pin has the taller rows and bigger writing
const LOOK = {
  post: { row: 84, head: 56, title: 17, facts: 12.5, percent: 11.5, titleY: 23, factsY: 45, barY: 62, barH: 6 },
  pin: { row: 104, head: 72, title: 19, facts: 13.5, percent: 12.5, titleY: 30, factsY: 56, barY: 76, barH: 7 },
}

// up to this many get the big layouts
const FEW = 3

function factsOf(item) {
  if (item.type !== 'series') return 'Movie'
  const season = item.season === null ? '' : `${seasonCode(item.season)} · `
  return `${season}${item.watched} of ${item.total ?? '?'} episodes`
}

// how far into the season, from 0 to 1, or null when there is no bar to show
function progressOf(item) {
  const total = Number(item.total)
  return item.type === 'series' && total > 0 ? Math.min(1, item.watched / total) : null
}

// A bar from left, with the percentage ending at right. y is the bar's top.
function drawBar(ctx, done, left, right, y, height, size, c) {
  const width = right - left - 40
  box(ctx, left, y, width, height, c.track, height / 2)
  if (done > 0) box(ctx, left, y, Math.max(height, width * done), height, c.series, height / 2)
  text(ctx, `${Math.round(done * 100)}%`, right, y + height / 2, `600 ${size}px ${BODY}`, c.muted, 'right')
}

// One show on its own: a large poster, with the writing centred under it
function drawAlone(ctx, item, img, top, bottom, c) {
  const done = progressOf(item)
  const titleFont = `22px ${TITLE_SERIF}`
  ctx.font = titleFont
  const title = wrap(ctx, item.name, INNER, 2)
  const below = title.length * 27 + 24 + (done === null ? 0 : 22)
  const posterH = Math.min(bottom - top - below - 14, INNER * 1.5)
  const posterW = posterH / 1.5
  let y = top + (bottom - top - posterH - 14 - below) / 2

  poster(ctx, img, (WIDTH - posterW) / 2, y, posterW, posterH, 8)
  y += posterH + 14
  for (const line of title) {
    text(ctx, line, WIDTH / 2, y + 13, titleFont, c.text, 'center')
    y += 27
  }
  text(ctx, factsOf(item), WIDTH / 2, y + 11, `500 14px ${BODY}`, c.muted, 'center')
  if (done !== null) {
    const half = Math.max(posterW, 200) / 2
    drawBar(ctx, done, WIDTH / 2 - half, WIDTH / 2 + half, y + 32, 7, 13, c)
  }
}

// A tall row for two or three shows. y is its top edge.
function drawBigRow(ctx, item, img, y, height, c) {
  const posterH = height - 12
  const posterW = posterH / 1.5
  cardBox(ctx, PAD, y, INNER, height, 10)
  poster(ctx, img, PAD + 6, y + 6, posterW, posterH, 6)

  const left = PAD + 6 + posterW + 14
  const right = PAD + INNER - 12
  const done = progressOf(item)
  const titleFont = `20px ${TITLE_SERIF}`
  ctx.font = titleFont
  const title = wrap(ctx, item.name, right - left, 2)

  // beside a large poster the facts may need a second line, so nothing is cut off
  const factsFont = `500 13.5px ${BODY}`
  ctx.font = factsFont
  // a break goes after the season, not in the middle of the episode count
  const all = factsOf(item)
  const facts = ctx.measureText(all).width <= right - left ? [all] : all.split(' · ')

  // the writing sits in the middle of the row
  const block = title.length * 25 + 24 + (facts.length - 1) * 19 + (done === null ? 0 : 24)
  let at = y + (height - block) / 2
  for (const line of title) {
    text(ctx, line, left, at + 12, titleFont, c.text)
    at += 25
  }
  facts.forEach((line, i) => text(ctx, line, left, at + 11 + i * 19, factsFont, c.muted))
  at += (facts.length - 1) * 19
  if (done !== null) drawBar(ctx, done, left, right, at + 34, 7, 12.5, c)
}

// One row. y is its top edge.
function drawRow(ctx, item, img, y, c, look) {
  const posterH = look.row - 12
  const posterW = posterH / 1.5
  cardBox(ctx, PAD, y, INNER, look.row, 8)
  poster(ctx, img, PAD + 6, y + 6, posterW, posterH)

  // where the writing starts
  const left = PAD + 6 + posterW + 12
  const right = PAD + INNER - 12
  const done = progressOf(item)
  // a movie has no bar, so its writing sits lower to stay centred
  const shift = done === null ? 6 : 0

  const titleFont = `${look.title}px ${TITLE_SERIF}`
  ctx.font = titleFont
  text(ctx, fit(ctx, item.name, right - left), left, y + look.titleY + shift, titleFont, c.text)
  text(ctx, factsOf(item), left, y + look.factsY + shift, `500 ${look.facts}px ${BODY}`, c.muted)
  if (done !== null) drawBar(ctx, done, left, right, y + look.barY, look.barH, look.percent, c)
}

async function draw(items, size) {
  const [posters] = await Promise.all([
    // the big layouts need a sharper poster
    Promise.all(items.map((item) => loadPoster(item.poster, items.length <= FEW ? 'w500' : 'w342'))),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { top, bottom } = frame(size)
  const post = size.id === 'post'
  const head = HEADS[size.id]
  const look = LOOK[size.id]
  const bodyTop = top + look.head // below the heading
  const few = items.length <= FEW
  const perPicture = few ? FEW : Math.max(1, Math.floor((bottom - bodyTop + GAP) / (look.row + GAP)))
  // two or three share the height between them
  const bigRow = (bottom - bodyTop - GAP * (items.length - 1)) / items.length
  const pictures = []
  for (let first = 0; first < items.length; first += perPicture) {
    const { canvas, ctx } = newCanvas(size.height)

    // every picture has the same heading
    text(ctx, 'Currently Watching', WIDTH / 2, top + head.titleY, `${head.title}px ${TITLE_SERIF}`, c.text, 'center')
    text(ctx, `${items.length} in progress`, WIDTH / 2, top + head.subY + (post ? 1 : 0), `500 ${head.sub}px ${BODY}`, c.muted, 'center')

    if (items.length === 1) {
      drawAlone(ctx, items[0], posters[0], bodyTop, bottom, c)
    } else {
      items.slice(first, first + perPicture).forEach((item, i) => {
        const img = posters[first + i]
        if (few) drawBigRow(ctx, item, img, bodyTop + i * (bigRow + GAP), bigRow, c)
        else drawRow(ctx, item, img, bodyTop + i * (look.row + GAP), c, look)
      })
    }

    drawFooter(ctx, size.height)
    pictures.push(canvas)
  }
  return pictures.length === 1 ? pictures[0] : pictures
}

// items are { name, type, poster, season, watched, total }.
// Returns 'shared', 'cancelled' or 'saved'
export function shareWatching(items) {
  return sendSized({
    draw: (size) => draw(items, size),
    name: () => 'cinepipe-in-progress',
  })
}

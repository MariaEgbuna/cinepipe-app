// What I am watching now, as a picture: a centred heading, then a card for each,
// made of the title's wide image with its name and how far in I am on top.
// The cards share the height when there are few. One title on its own gets a
// large poster in the middle, with its wide image across the top. It has the
// same two sizes as the other list pictures. When the cards do not fit in one
// picture, they carry on in the next.
import {
  BODY, TITLE_SERIF, WIDTH,
  box, drawFooter, fit, loadAssets, newCanvas, pictureColours, text, wrap,
} from './shareImage'
import { drawBackdrop, loadBackdrop } from './shareBackdrop'
import { loadPoster, poster } from './shareTop'
import { HEADS, frame, sendSized } from './shareSizes'
import { formatRuntime, seasonCode } from './format'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 8
// a Pin has the taller cards and bigger writing
const LOOK = {
  post: { row: 84, head: 56, title: 18, facts: 11.5 },
  pin: { row: 104, head: 72, title: 20, facts: 12.5 },
}

// up to this many share the whole height between them
const FEW = 3

function factsOf(item) {
  if (item.type !== 'series') {
    return ['Movie', formatRuntime(item.runtime)].filter(Boolean).join(' \u00b7 ')
  }
  const season = item.season === null ? '' : `${seasonCode(item.season)} \u00b7 `
  return `${season}${item.watched} of ${item.total ?? '?'} episodes`
}

// how far into the season, from 0 to 1, or null when there is no bar to show
function progressOf(item) {
  const total = Number(item.total)
  return item.type === 'series' && total > 0 ? Math.min(1, item.watched / total) : null
}

// One title on its own: a large poster, with the writing centred under it
function drawAlone(ctx, item, img, top, bottom, c) {
  const done = progressOf(item)
  const titleFont = `24px ${TITLE_SERIF}`
  ctx.font = titleFont
  const title = wrap(ctx, item.name, INNER, 2)
  const below = title.length * 29 + 24 + (done === null ? 0 : 40)
  const posterH = Math.min(bottom - top - below - 18, INNER * 1.5)
  const posterW = posterH / 1.5
  let y = top + (bottom - top - posterH - 18 - below) / 2

  poster(ctx, img, (WIDTH - posterW) / 2, y, posterW, posterH, 8)
  y += posterH + 18
  for (const line of title) {
    text(ctx, line, WIDTH / 2, y + 14, titleFont, c.text, 'center')
    y += 29
  }
  text(ctx, factsOf(item), WIDTH / 2, y + 11, `500 14px ${BODY}`, c.muted, 'center')
  if (done !== null) {
    const width = Math.max(posterW, 200)
    const left = (WIDTH - width) / 2
    box(ctx, left, y + 30, width, 7, c.track, 3.5)
    if (done > 0) box(ctx, left, y + 30, Math.max(7, width * done), 7, c.series, 3.5)
    text(ctx, `${Math.round(done * 100)}%`, WIDTH / 2, y + 50, `600 12px ${BODY}`, c.muted, 'center')
  }
}

// Fills the card with the image, cutting what does not fit. A poster keeps its
// upper part, where the faces usually are.
function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const cutW = w / scale
  const cutH = h / scale
  const fromY = (img.naturalHeight - cutH) * (img.naturalHeight > img.naturalWidth ? 0.2 : 0.3)
  ctx.drawImage(img, (img.naturalWidth - cutW) / 2, fromY, cutW, cutH, x, y, w, h)
}

// darkens the card from one edge, so white writing reads over any image
function shade(ctx, x, y, w, h, from, to, strength) {
  const fade = ctx.createLinearGradient(...from, ...to)
  fade.addColorStop(0, `rgba(0, 0, 0, ${strength})`)
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = fade
  ctx.fillRect(x, y, w, h)
}

// One card. y is its top edge. The writing is white in both looks, since it
// sits on the darkened image.
function drawCard(ctx, item, img, y, height, look, c) {
  const done = progressOf(item)
  // larger cards have a little larger writing
  const grow = Math.min(1.25, Math.max(1, height / 110))

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(PAD, y, INNER, height, 10)
  ctx.clip()
  box(ctx, PAD, y, INNER, height, '#1b1b1f', 0)
  if (img) cover(ctx, img, PAD, y, INNER, height)
  shade(ctx, PAD, y, INNER, height, [PAD, 0], [PAD + INNER * 0.7, 0], 0.82)
  shade(ctx, PAD, y, INNER, height, [0, y + height], [0, y + height * 0.4], 0.7)

  const left = PAD + 12
  const right = PAD + INNER - 12
  const factsY = y + height - 16
  const titleFont = `${look.title * grow}px ${TITLE_SERIF}`
  ctx.font = titleFont
  text(ctx, fit(ctx, item.name, right - left), left, factsY - 18 * grow, titleFont, '#ffffff')
  text(ctx, factsOf(item), left, factsY, `500 ${look.facts * grow}px ${BODY}`, '#e4e4e7')

  // the bar runs along the bottom edge
  if (done !== null) {
    text(ctx, `${Math.round(done * 100)}%`, right, factsY, `600 ${look.facts * grow}px ${BODY}`, '#ffffff', 'right')
    box(ctx, PAD, y + height - 5, INNER, 5, 'rgba(255, 255, 255, 0.28)', 0)
    box(ctx, PAD, y + height - 5, INNER * done, 5, c.series, 0)
  }
  ctx.restore()
}

async function draw(items, size) {
  const alone = items.length === 1
  const [images, backdrop] = await Promise.all([
    Promise.all(
      items.map(async (item) => {
        if (alone) return loadPoster(item.poster, 'w500')
        // the wide image, or the poster when there is none
        const wide = await loadBackdrop(item.backdrop, 'w780')
        return wide ?? loadPoster(item.poster, 'w500')
      }),
    ),
    alone ? loadBackdrop(items[0].backdrop) : null,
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
    // the heading sits on top of the image, so it is always the soft one here
    drawBackdrop(ctx, backdrop, size.id, top)

    // every picture has the same heading
    text(ctx, 'Currently Watching', WIDTH / 2, top + head.titleY, `${head.title}px ${TITLE_SERIF}`, c.text, 'center')

    if (alone) {
      drawAlone(ctx, items[0], images[0], bodyTop, bottom, c)
    } else {
      text(ctx, `${items.length} in progress`, WIDTH / 2, top + head.subY + (post ? 1 : 0), `500 ${head.sub}px ${BODY}`, c.muted, 'center')
      items.slice(first, first + perPicture).forEach((item, i) => {
        const height = few ? bigRow : look.row
        drawCard(ctx, item, images[first + i], bodyTop + i * (height + GAP), height, look, c)
      })
    }

    drawFooter(ctx, size.height)
    pictures.push(canvas)
  }
  return pictures.length === 1 ? pictures[0] : pictures
}

// items are { name, type, poster, backdrop, runtime, season, watched, total }.
// Returns 'shared', 'cancelled' or 'saved'
export function shareWatching(items) {
  return sendSized({
    draw: (size) => draw(items, size),
    name: () => 'cinepipe-in-progress',
  })
}

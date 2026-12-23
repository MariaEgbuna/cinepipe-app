// What I am watching now, as a picture: a centred heading, then one row for each,
// with the poster on the left, and the title, season and how far in I am on the right. It has the
// same three sizes as the other list pictures. When the rows do not fit in one
// picture, they carry on in the next.
import {
  BODY, TITLE_SERIF, WIDTH,
  box, cardBox, drawFooter, fit, loadAssets, newCanvas, pictureColours, text,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { seasonCode } from './format'

const PAD = 20
const INNER = WIDTH - PAD * 2
const ROW = 72
const GAP = 8
const POSTER_H = ROW - 12
const POSTER_W = POSTER_H / 1.5
// where the writing starts, from the left edge of the row
const TEXT_X = 6 + POSTER_W + 12

// One row. y is its top edge.
function drawRow(ctx, item, img, y, c) {
  cardBox(ctx, PAD, y, INNER, ROW, 8)
  poster(ctx, img, PAD + 6, y + 6, POSTER_W, POSTER_H)

  const left = PAD + TEXT_X
  const right = PAD + INNER - 12
  const isSeries = item.type === 'series'
  const total = Number(item.total)
  const hasBar = isSeries && total > 0
  // a movie has no bar, so its writing sits lower to stay centred
  const shift = hasBar ? 0 : 6

  const titleFont = `15px ${TITLE_SERIF}`
  ctx.font = titleFont
  text(ctx, fit(ctx, item.name, right - left), left, y + 24 + shift, titleFont, c.text)

  let facts = 'Movie'
  if (isSeries) {
    const season = item.season === null ? '' : `${seasonCode(item.season)} · `
    facts = `${season}${item.watched} of ${item.total ?? '?'} episodes`
  }
  text(ctx, facts, left, y + 42 + shift, `500 10.5px ${BODY}`, c.muted)

  if (hasBar) {
    const done = Math.min(1, item.watched / total)
    const barWidth = right - left - 36
    box(ctx, left, y + 52, barWidth, 5, c.track, 3)
    if (done > 0) box(ctx, left, y + 52, Math.max(5, barWidth * done), 5, c.series, 3)
    text(ctx, `${Math.round(done * 100)}%`, right, y + 54.5, `600 10px ${BODY}`, c.muted, 'right')
  }
}

async function draw(items, type, size) {
  const [posters] = await Promise.all([
    Promise.all(items.map((item) => loadPoster(item.poster))),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { top, bottom } = frame(size)
  const bodyTop = top + 60 // below the heading
  const perPicture = Math.max(1, Math.floor((bottom - bodyTop + GAP) / (ROW + GAP)))

  const what = { movie: 'movies ', series: 'series ' }[type] ?? ''
  const pictures = []
  for (let first = 0; first < items.length; first += perPicture) {
    const { canvas, ctx } = newCanvas(size.height)

    // every picture has the same heading
    text(ctx, 'Now watching', WIDTH / 2, top + 15, `26px ${TITLE_SERIF}`, c.text, 'center')
    text(ctx, `${items.length} ${what}in progress`, WIDTH / 2, top + 41, `500 11px ${BODY}`, c.muted, 'center')

    items.slice(first, first + perPicture).forEach((item, i) => {
      drawRow(ctx, item, posters[first + i], bodyTop + i * (ROW + GAP), c)
    })

    drawFooter(ctx, size.height)
    pictures.push(canvas)
  }
  return pictures.length === 1 ? pictures[0] : pictures
}

// items are { name, type, poster, season, watched, total }, and type is the
// Movies / Series choice on the Diary ('all', 'movie' or 'series').
// Returns 'shared', 'cancelled' or 'saved'
export function shareWatching(items, type) {
  const about = type === 'all' ? '' : `-${type === 'movie' ? 'movies' : 'series'}`
  return sendSized({
    draw: (size) => draw(items, type, size),
    name: () => `cinepipe-in-progress${about}`,
  })
}

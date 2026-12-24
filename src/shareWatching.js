// What I am watching now, as a picture: a centred heading, then one row for each,
// with the poster on the left, and the title, season and how far in I am on the right. It has the
// same two sizes as the other list pictures. When the rows do not fit in one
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
const GAP = 8
// a Post has taller rows and bigger writing
const LOOK = {
  post: { row: 84, head: 56, title: 17, facts: 12.5, percent: 11.5, titleY: 23, factsY: 45, barY: 62, barH: 6 },
  pin: { row: 72, head: 60, title: 15, facts: 10.5, percent: 10, titleY: 24, factsY: 42, barY: 52, barH: 5 },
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
  const isSeries = item.type === 'series'
  const total = Number(item.total)
  const hasBar = isSeries && total > 0
  // a movie has no bar, so its writing sits lower to stay centred
  const shift = hasBar ? 0 : 6

  const titleFont = `${look.title}px ${TITLE_SERIF}`
  ctx.font = titleFont
  text(ctx, fit(ctx, item.name, right - left), left, y + look.titleY + shift, titleFont, c.text)

  let facts = 'Movie'
  if (isSeries) {
    const season = item.season === null ? '' : `${seasonCode(item.season)} · `
    facts = `${season}${item.watched} of ${item.total ?? '?'} episodes`
  }
  text(ctx, facts, left, y + look.factsY + shift, `500 ${look.facts}px ${BODY}`, c.muted)

  if (hasBar) {
    const done = Math.min(1, item.watched / total)
    const barWidth = right - left - 40
    box(ctx, left, y + look.barY, barWidth, look.barH, c.track, 3)
    if (done > 0) box(ctx, left, y + look.barY, Math.max(5, barWidth * done), look.barH, c.series, 3)
    text(ctx, `${Math.round(done * 100)}%`, right, y + look.barY + look.barH / 2, `600 ${look.percent}px ${BODY}`, c.muted, 'right')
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
  const post = size.id === 'post'
  const look = LOOK[size.id]
  const bodyTop = top + look.head // below the heading
  const perPicture = Math.max(1, Math.floor((bottom - bodyTop + GAP) / (look.row + GAP)))

  const what = { movie: 'movies ', series: 'series ' }[type] ?? ''
  const pictures = []
  for (let first = 0; first < items.length; first += perPicture) {
    const { canvas, ctx } = newCanvas(size.height)

    // every picture has the same heading
    text(ctx, 'Now watching', WIDTH / 2, top + (post ? 12 : 15), `26px ${TITLE_SERIF}`, c.text, 'center')
    text(ctx, `${items.length} ${what}in progress`, WIDTH / 2, top + (post ? 37 : 41), `500 ${post ? 12.5 : 11}px ${BODY}`, c.muted, 'center')

    items.slice(first, first + perPicture).forEach((item, i) => {
      drawRow(ctx, item, posters[first + i], bodyTop + i * (look.row + GAP), c, look)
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

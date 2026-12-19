// What I am watching now, as a picture: a wall of posters, each series with
// its season and how far in I am. It has the same three sizes as the other
// list pictures.
import {
  BODY, HEADING, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, text, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { GAP, layOut } from './shareDropped'
import { frame, sendSized } from './shareSizes'

const PAD = 20

// the most tiles in each size, the last one "+N more" if needed
const MAX = { post: 15, pin: 20, story: 20 }

// "S02 · 10/20" in a label on a series poster, with a thin bar under it.
// x and y are the poster's left edge and bottom edge.
function progress(ctx, item, x, y, w, c) {
  if (item.type !== 'series') return
  const font = `600 8px ${BODY}`
  ctx.font = font
  const season = String(item.season).padStart(2, '0')
  const label = fit(ctx, `S${season} · ${item.watched}/${item.total ?? '?'}`, w - 8)
  const width = ctx.measureText(label).width + 8
  box(ctx, x + 3, y - 24, width, 13, 'rgba(0,0,0,0.72)', 3)
  text(ctx, label, x + 7, y - 17, font, '#f4f4f5')

  const total = Number(item.total)
  if (total > 0) {
    box(ctx, x + 3, y - 8, w - 6, 3, 'rgba(255,255,255,0.3)', 2)
    box(ctx, x + 3, y - 8, (w - 6) * Math.min(1, item.watched / total), 3, c.series, 2)
  }
}

async function draw(items, type, size) {
  const max = MAX[size.id]
  const shown = items.length > max ? items.slice(0, max - 1) : items
  const more = items.length - shown.length

  const [posters] = await Promise.all([
    Promise.all(shown.map((item) => loadPoster(item.poster))),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(size.height)

  const { top, bottom: bodyBottom, handle } = frame(size)
  const bodyTop = top + 60 // below the logo and heading

  drawLogo(ctx, PAD, top, 44)
  text(ctx, 'Now watching', PAD + 56, top + 13, `800 22px ${HEADING}`, c.text)
  const what = { movie: 'movies ', series: 'series ' }[type] ?? ''
  text(ctx, `${items.length} ${what}in progress`, PAD + 56, top + 35, `12px ${BODY}`, c.muted)

  const { width, cols, rows } = layOut(shown.length + (more ? 1 : 0), bodyBottom - bodyTop)
  const height = width * 1.5
  const left = (WIDTH - cols * width - (cols - 1) * GAP) / 2
  // any spare height is shared above and below the wall
  const startY = bodyTop + (bodyBottom - bodyTop - rows * height - (rows - 1) * GAP) / 2
  const at = (i) => [
    left + (i % cols) * (width + GAP),
    startY + Math.floor(i / cols) * (height + GAP),
  ]

  shown.forEach((item, i) => {
    const [x, y] = at(i)
    poster(ctx, posters[i], x, y, width, height)
    progress(ctx, item, x, y + height, width, c)
  })

  if (more) {
    const [x, y] = at(shown.length)
    box(ctx, x, y, width, height, c.card)
    text(ctx, `+${more}`, x + width / 2, y + height / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
    text(ctx, 'more', x + width / 2, y + height / 2 + 9, `11px ${BODY}`, c.muted, 'center')
  }

  drawHandle(ctx, handle)
  return canvas
}

// items are { type, poster, season, watched, total }, and type is the Movies /
// Series choice on the Diary ('all', 'movie' or 'series').
// Returns 'shared', 'cancelled' or 'saved'
export function shareWatching(items, type) {
  const about = type === 'all' ? '' : `-${type === 'movie' ? 'movies' : 'series'}`
  return sendSized({
    draw: (size) => draw(items, type, size),
    name: () => `cinepipe-in-progress${about}`,
  })
}

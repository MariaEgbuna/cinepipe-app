// A year's drops as a picture: a wall of posters, without the notes.
// It can show all drops, movies or series, in three sizes.
import {
  BODY, HEADING, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, text, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'

const PAD = 20
const INNER = WIDTH - PAD * 2
export const GAP = 7

// the most tiles in each size, the last one "+N more" if needed
const MAX = { post: 15, pin: 20, story: 20 }

// word goes in the heading: "15 movies dropped"
const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies', word: (n) => (n === 1 ? 'movie ' : 'movies ') },
  { id: 'series', label: 'Series', word: () => 'series ' },
]

// The poster size that fills the space best, for this many tiles.
// The In progress picture uses it too.
export function layOut(tiles, space) {
  let best = { width: 0 }
  for (let cols = Math.min(2, tiles); cols <= 5; cols += 1) {
    const rows = Math.ceil(tiles / cols)
    const width = Math.min(
      (INNER - GAP * (cols - 1)) / cols,
      (space - GAP * (rows - 1)) / rows / 1.5,
    )
    if (width > best.width) best = { width, cols, rows }
  }
  return best
}

// where a series was stopped, "S1 · 3/12", in a label on its poster
function stoppedAt(ctx, item, x, y, w) {
  if (item.type !== 'series') return
  const font = `600 8px ${BODY}`
  ctx.font = font
  const label = fit(ctx, `S${item.season} · ${item.watched}/${item.total ?? '?'}`, w - 8)
  const width = ctx.measureText(label).width + 8
  box(ctx, x + 3, y - 16, width, 13, 'rgba(0,0,0,0.72)', 3)
  text(ctx, label, x + 7, y - 9, font, '#f4f4f5')
}

async function draw(year, items, kind, size) {
  const dropped = kind.id === 'all' ? items : items.filter((item) => item.type === kind.id)
  const max = MAX[size.id]
  const shown = dropped.length > max ? dropped.slice(0, max - 1) : dropped
  const more = dropped.length - shown.length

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
  text(ctx, "Didn't make the cut", PAD + 56, top + 13, `800 22px ${HEADING}`, c.text)
  const what = kind.word?.(dropped.length) ?? ''
  text(ctx, `${year} · ${dropped.length} ${what}dropped`, PAD + 56, top + 35, `12px ${BODY}`, c.muted)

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
    stoppedAt(ctx, item, x, y + height, width)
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

// Returns 'shared', 'cancelled' or 'saved'
export async function shareDropped(year, { dropped }) {
  // no button for a kind with nothing dropped
  const kinds = KINDS.filter((k) => k.id === 'all' || dropped.some((item) => item.type === k.id))

  const find = (id) => kinds.find((k) => k.id === id)
  return sendSized({
    rows: [{ options: kinds, value: 'all' }],
    draw: (size, id) => draw(year, dropped, find(id), size),
    name: (id) => {
      const about = id === 'all' ? '' : `-${find(id).label.toLowerCase()}`
      return `cinepipe-dropped-${year}${about}`
    },
  })
}

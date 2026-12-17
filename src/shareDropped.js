// A year's drops as a picture: a wall of posters, without the notes.
// It can show all drops, movies or series, in three sizes.
import {
  BODY, HEADING, HEIGHT, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, sendPictures, text, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 7

// max is the most tiles, the last one "+N more" if needed. A story keeps the
// inset clear at the top and bottom, where Instagram puts its buttons.
const SIZES = [
  { id: 'post', label: 'Post 4:5', height: 450, inset: 0, max: 15 },
  { id: 'pin', label: 'Pin 2:3', height: 540, inset: 0, max: 20 },
  { id: 'story', label: 'Story 9:16', height: HEIGHT, inset: 83, max: 20 },
]

// word goes in the heading: "15 movies dropped"
const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies', word: (n) => (n === 1 ? 'movie ' : 'movies ') },
  { id: 'series', label: 'Series', word: () => 'series ' },
]

const SIZE_KEY = 'cinepipe-dropped-size'

// the size used last time, if the browser kept it
function lastSize() {
  try {
    const id = localStorage.getItem(SIZE_KEY)
    return SIZES.some((size) => size.id === id) ? id : 'post'
  } catch {
    return 'post'
  }
}

function rememberSize(id) {
  try {
    localStorage.setItem(SIZE_KEY, id)
  } catch {
    // private windows may refuse; the picture is still made
  }
}

// The poster size that fills the space best, for this many tiles
function layOut(tiles, space) {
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
  const shown = dropped.length > size.max ? dropped.slice(0, size.max - 1) : dropped
  const more = dropped.length - shown.length

  const [posters] = await Promise.all([
    Promise.all(shown.map((item) => loadPoster(item.poster))),
    // text must be measured in its own font
    loadAssets(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(size.height)

  const top = size.inset ? size.inset + 6 : 32
  const bodyTop = top + 60 // below the logo and heading
  const bodyBottom = size.height - (size.inset ? size.inset + 26 : 42) // above the handle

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

  drawHandle(ctx, size.height - (size.inset ? size.inset + 12 : 28))
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareDropped(year, { dropped }) {
  // no button for a kind with nothing dropped
  const kinds = KINDS.filter((k) => k.id === 'all' || dropped.some((item) => item.type === k.id))

  const make = async ([kindId, sizeId]) => {
    const kind = kinds.find((k) => k.id === kindId)
    const size = SIZES.find((one) => one.id === sizeId)
    const canvas = await draw(year, dropped, kind, size)
    rememberSize(size.id)
    const about = kind.id === 'all' ? '' : `-${kind.label.toLowerCase()}`
    const shape = size.id === 'post' ? '' : `-${size.id}`
    return [{ canvas, fileName: `cinepipe-dropped-${year}${about}${shape}.png` }]
  }

  const first = ['all', lastSize()]
  return sendPictures(await make(first), {
    rows: [
      { options: kinds, value: first[0] },
      { options: SIZES, value: first[1] },
    ],
    make,
  })
}

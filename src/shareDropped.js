// A year's drops as a picture: a wall of posters, without the notes.
// It can show all drops, movies or series, in two sizes. A Post shows them all,
// across as many pictures as it takes.
import {
  BODY, HEADING, TITLE_SERIF, WIDTH,
  box, cardBox, drawFooter, fit, loadAssets, newCanvas, pictureColours, signatureY, text,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { HEADS, frame, sendSized } from './shareSizes'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 7

// A Post carries on to more pictures, this many to each
const PER_POST = 12
// the most tiles on a Pin, the last one "+N more" if needed
const PIN_MAX = 20

// word goes in the heading: "15 movies dropped"
const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies', word: (n) => (n === 1 ? 'movie ' : 'movies ') },
  { id: 'series', label: 'Series', word: () => 'series ' },
]

// The poster size that fills the space best, for this many tiles
function layOut(tiles, space, most = 5) {
  let best = { width: 0 }
  for (let cols = Math.min(2, tiles); cols <= most; cols += 1) {
    const rows = Math.ceil(tiles / cols)
    const width = Math.min(
      (INNER - GAP * (cols - 1)) / cols,
      (space - GAP * (rows - 1)) / rows / 1.5,
    )
    if (width > best.width) best = { width, cols, rows }
  }
  return best
}

// "2026 · 29 dropped · 14 movies · 15 series" for all drops, leaving out a kind
// with none. A single kind shows only its own count: "2026 · 14 movies dropped".
function headline(year, dropped, kind) {
  if (kind.id !== 'all') return `${year} · ${dropped.length} ${kind.word(dropped.length)}dropped`
  const movies = dropped.filter((item) => item.type === 'movie').length
  const series = dropped.length - movies
  return [
    year,
    `${dropped.length} dropped`,
    movies ? `${movies} ${movies === 1 ? 'movie' : 'movies'}` : null,
    series ? `${series} series` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

// where a series was stopped, "S1 · 3/12", in a label on its poster
function stoppedAt(ctx, item, x, y, w, big) {
  if (item.type !== 'series') return
  const font = `600 ${big ? 10.5 : 8}px ${BODY}`
  const height = big ? 17 : 13
  ctx.font = font
  const label = fit(ctx, `S${item.season} · ${item.watched}/${item.total ?? '?'}`, w - 8)
  const width = ctx.measureText(label).width + 8
  box(ctx, x + 3, y - height - 3, width, height, 'rgba(0,0,0,0.72)', 3)
  text(ctx, label, x + 7, y - 3 - height / 2, font, '#f4f4f5')
}

// The size and places of one picture's tiles. every picture of a set has
// posters of one size, and one or two are not blown up.
function places(tiles, many, size, top, bottom) {
  const post = size.id === 'post'
  const space = bottom - top
  const fitted = layOut(many ? PER_POST : Math.max(3, tiles), space, post ? 4 : 5)
  const { width } = fitted
  const cols = Math.min(fitted.cols, tiles)
  const height = width * 1.5
  const rows = Math.ceil(tiles / cols)
  const left = (WIDTH - cols * width - (cols - 1) * GAP) / 2
  // any spare height is shared above and below the wall
  const startY = top + (space - rows * height - (rows - 1) * GAP) / 2
  const at = (i) => [
    left + (i % cols) * (width + GAP),
    startY + Math.floor(i / cols) * (height + GAP),
  ]
  return { width, height, at }
}

async function draw(year, items, kind, size) {
  const dropped = kind.id === 'all' ? items : items.filter((item) => item.type === kind.id)
  const post = size.id === 'post'
  const pages = []
  let more = 0
  if (post) {
    for (let i = 0; i < dropped.length; i += PER_POST) pages.push(dropped.slice(i, i + PER_POST))
  } else {
    pages.push(dropped.length > PIN_MAX ? dropped.slice(0, PIN_MAX - 1) : dropped)
    more = dropped.length - pages[0].length
  }

  // text must be measured in its own font
  await loadAssets()
  const c = pictureColours()
  const { top, bottom: bodyBottom } = frame(size)
  const head = HEADS[size.id]
  const bodyTop = top + head.height + (post ? 4 : 0) // below the heading

  const canvases = []
  for (const [page, shown] of pages.entries()) {
    const posters = await Promise.all(shown.map((item) => loadPoster(item.poster)))
    const { canvas, ctx } = newCanvas(size.height)

    text(ctx, "Couldn't finish", WIDTH / 2, top + head.titleY, `${head.title}px ${TITLE_SERIF}`, c.text, 'center')
    text(ctx, headline(year, dropped, kind), WIDTH / 2, top + head.subY + (post ? 1 : 0), `500 ${head.sub}px ${BODY}`, c.muted, 'center')

    const tiles = shown.length + (more ? 1 : 0)
    const { width, height, at } = places(tiles, pages.length > 1, size, bodyTop, bodyBottom)

    shown.forEach((item, i) => {
      const [x, y] = at(i)
      poster(ctx, posters[i], x, y, width, height)
      // the bigger label, where the poster is wide enough for it
      stoppedAt(ctx, item, x, y + height, width, width >= 70)
    })

    if (more) {
      const [x, y] = at(shown.length)
      cardBox(ctx, x, y, width, height)
      text(ctx, `+${more}`, x + width / 2, y + height / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
      text(ctx, 'more', x + width / 2, y + height / 2 + 9, `11px ${BODY}`, c.muted, 'center')
    }

    // which picture of the set this is, level with the signature
    if (pages.length > 1) {
      text(ctx, `${page + 1} / ${pages.length}`, PAD, signatureY(size.height), `500 10px ${BODY}`, c.faint)
    }
    drawFooter(ctx, size.height)
    canvases.push(canvas)
  }
  return canvases.length === 1 ? canvases[0] : canvases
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

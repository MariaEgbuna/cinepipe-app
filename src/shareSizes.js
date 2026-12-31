// The two shapes of a picture, and the window that offers them.
import { sendPictures } from './shareImage'

export const SIZES = [
  { id: 'post', label: 'Post 3:4', height: 480 },
  { id: 'pin', label: 'Pin 9:16', height: 640 },
]

// where the heading starts, and where the space under the list ends
// A Post sits a little closer to its edges, to leave more for what it shows.
// A Pin is very tall, and Pinterest may trim its top and bottom in the feed, so
// everything stays inside the middle of it.
export function frame({ id, height }) {
  return id === 'post' ? { top: 22, bottom: height - 38 } : { top: 52, bottom: height - 68 }
}

// The heading over a list: the sizes of the title and the line under it, where
// their middles sit below the top, and where the list can start
export const HEADS = {
  post: { title: 26, titleY: 12, sub: 12.5, subY: 36, height: 52 },
  pin: { title: 32, titleY: 16, sub: 14, subY: 48, height: 72 },
}

// one size is remembered for all the list pictures
const SIZE_KEY = 'cinepipe-picture-size'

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

// Shows the pictures with a button for each size. draw(size, ...picks) gives the
// canvas, or a list of canvases when it takes more than one, and name(...picks) the file name without its ending. rows are any
// other buttons, as sendPictures takes them, and picks are the ids chosen there.
export async function sendSized({ draw, name, rows = [] }) {
  const make = async (values) => {
    const picks = values.slice(0, -1)
    const size = SIZES.find((one) => one.id === values.at(-1))
    const drawn = await draw(size, ...picks)
    rememberSize(size.id)
    const shape = size.id === 'post' ? '' : `-${size.id}`
    // a picture can come back as several, numbered in their file names
    const canvases = Array.isArray(drawn) ? drawn : [drawn]
    return canvases.map((canvas, i) => ({
      canvas,
      fileName: `${name(...picks)}${shape}${canvases.length > 1 ? `-${i + 1}` : ''}.png`,
    }))
  }

  const all = [...rows, { options: SIZES, value: lastSize() }]
  return sendPictures(await make(all.map((row) => row.value)), { rows: all, make })
}

// Where n posters go in a space: as big as they can be, every row centred and
// the whole block in the middle. below is room kept under each poster.
export function fitPosters(n, { top, bottom, width = 320, gap = 8, below = 0, largest = 180 }) {
  const height = bottom - top
  let best = { w: 0 }
  for (let cols = 1; cols <= Math.min(n, 6); cols += 1) {
    const rows = Math.ceil(n / cols)
    const byWidth = (width - gap * (cols - 1)) / cols
    const byHeight = ((height - gap * (rows - 1)) / rows - below) / 1.5
    const w = Math.min(byWidth, byHeight, largest)
    if (w > best.w) best = { w, cols, rows }
  }
  const { w, cols, rows } = best
  const h = w * 1.5
  const startY = top + (height - rows * (h + below) - gap * (rows - 1)) / 2
  const places = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, n - row * cols)
    const left = (360 - inRow * w - (inRow - 1) * gap) / 2
    return [left + (i % cols) * (w + gap), startY + row * (h + below + gap)]
  })
  return { w, h, places }
}

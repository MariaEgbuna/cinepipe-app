// The three shapes of a list picture, and the window that offers them.
import { HEIGHT, STORY_INSET, sendPictures } from './shareImage'

// A story keeps the inset clear at the top and bottom, where Instagram puts
// its buttons. Here height is the whole picture, the inset included.
export const SIZES = [
  { id: 'post', label: 'Post 4:5', height: 450, inset: 0 },
  { id: 'pin', label: 'Pin 2:3', height: 540, inset: 0 },
  { id: 'story', label: 'Story 9:16', height: HEIGHT, inset: STORY_INSET },
]

// where the heading starts, where the space under the list ends, and the handle
export function frame({ height, inset }) {
  return {
    top: inset ? inset + 6 : 32,
    bottom: height - (inset ? inset + 26 : 42),
    handle: height - (inset ? inset + 12 : 28),
  }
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

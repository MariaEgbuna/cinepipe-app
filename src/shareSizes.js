// The two shapes of a picture, and the window that offers them.
import { sendPictures } from './shareImage'

export const SIZES = [
  { id: 'post', label: 'Post 4:5', height: 450 },
  { id: 'pin', label: 'Pin 2:3', height: 540 },
]

// The rankings pictures post at 3:4, the tallest Instagram takes, which gives
// their posters more room. It shares the Post id, so the choice is remembered.
export const TALL_SIZES = [{ id: 'post', label: 'Post 3:4', height: 480 }, SIZES[1]]

// where the heading starts, and where the space under the list ends
export function frame({ height }) {
  return { top: 32, bottom: height - 42 }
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
// sizes are the shapes offered, when not the usual two.
export async function sendSized({ draw, name, rows = [], sizes = SIZES }) {
  const make = async (values) => {
    const picks = values.slice(0, -1)
    const size = sizes.find((one) => one.id === values.at(-1))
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

  const all = [...rows, { options: sizes, value: lastSize() }]
  return sendPictures(await make(all.map((row) => row.value)), { rows: all, make })
}

// The best or worst movies or series as a picture: posters and ratings in
// order, in three sizes. Also loads and draws posters for the other pictures.
import {
  HEADING, MONO, WIDTH,
  PosterError, box, drawLogo, loadAssets, newCanvas, pictureColours, text, drawHandle,
} from './shareImage'
import { frame, sendSized } from './shareSizes'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 8
const RATING_H = 18 // the rating under each poster

// How many titles go in the picture
export const SHARE_ROWS = { movie: 10, series: 5 }

// Posters already loaded for a picture, so sharing again needs no download
const loaded = new Map()
const POSTER_WAIT = 8000 // how long one try may take
const POSTER_TRIES = 2 // a slow or dropped download gets one more go

function tryPoster(url) {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = setTimeout(() => resolve(null), POSTER_WAIT)
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
}

// A poster that can be drawn into a picture. A title with no poster gives
// null, and one that fails to download throws a PosterError.
// The '?share' keeps the browser from reusing the copy already on screen,
// which was not loaded with permission to draw it.
// A try that times out is repeated with the same address: the browser has
// usually finished the download by then, so the second try is quick.
// size is TMDB's width in pixels: ask for more where a poster is drawn large
export async function loadPoster(path, size = 'w342') {
  if (!path) return null
  const url = `https://image.tmdb.org/t/p/${size}${path}?share`
  if (loaded.has(url)) return loaded.get(url)
  for (let i = 0; i < POSTER_TRIES; i += 1) {
    const img = await tryPoster(url)
    if (img) {
      loaded.set(url, img)
      return img
    }
  }
  throw new PosterError(`The poster ${path} did not load`)
}

export function poster(ctx, img, x, y, w, h, radius = 4) {
  if (img) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.clip()
    ctx.drawImage(img, x, y, w, h)
    ctx.restore()
  } else {
    box(ctx, x, y, w, h, pictureColours().placeholder, radius)
  }
}

// How many posters go in each row. Ten movies are two rows of five on a Post,
// and three, four, three on the taller sizes; series go three to a row.
function rowsFor(count, type, size) {
  if (type === 'movie' && count === 10) return size.id === 'post' ? [5, 5] : [3, 4, 3]
  const across = count === 4 ? 2 : 3
  const rows = []
  for (let left = count; left > 0; left -= across) rows.push(Math.min(across, left))
  return rows
}

// the place in the list, on the poster's top corner
function rank(ctx, number, x, y) {
  box(ctx, x + 3, y + 3, 16, 16, 'rgba(0,0,0,0.78)', 8)
  text(ctx, String(number), x + 11, y + 11.5, `700 9px ${MONO}`, '#ffffff', 'center')
}

async function draw({ type, worst, kicker, rows }, size) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    // text must be measured in its own font
    loadAssets()
      .then(() => document.fonts.load(`700 12px ${HEADING}`))
      .catch(() => {}),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(size.height)
  const { top, bottom, handle } = frame(size)

  // the logo, with what the list is beside it
  drawLogo(ctx, PAD, top, 44)
  const headX = PAD + 56
  text(ctx, kicker.toUpperCase().split('').join('\u200a'), headX, top + 8, `600 10px ${MONO}`, worst ? c.worst : c.best)
  text(ctx, worst ? 'Hall of Shame' : 'Hall of Fame', headX, top + 30, `800 28px ${HEADING}`, c.text)

  const listTop = top + 56 // below the logo and headline
  const counts = rowsFor(rows.length, type, size)
  const across = Math.max(...counts)
  // the largest poster that fits both across and down
  const width = Math.min(
    (INNER - GAP * (across - 1)) / across,
    ((bottom - listTop - GAP * (counts.length - 1)) / counts.length - RATING_H) / 1.5,
  )
  const height = width * 1.5
  const cell = height + RATING_H
  // any spare height is shared above and below the posters
  let y = listTop + (bottom - listTop - counts.length * cell - (counts.length - 1) * GAP) / 2

  let i = 0
  for (const count of counts) {
    let x = (WIDTH - count * width - (count - 1) * GAP) / 2
    for (let n = 0; n < count; n += 1) {
      poster(ctx, posters[i], x, y, width, height)
      rank(ctx, i + 1, x, y)
      text(ctx, rows[i].rating, x + width / 2, y + height + 11, `700 11px ${MONO}`, rows[i].colour, 'center')
      x += width + GAP
      i += 1
    }
    y += cell + GAP
  }

  drawHandle(ctx, handle)
  return canvas
}

// fileName has no ending. Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ fileName, ...list }) {
  return sendSized({
    draw: (size) => draw(list, size),
    name: () => fileName,
  })
}

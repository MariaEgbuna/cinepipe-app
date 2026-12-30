// The best or worst movies or series as a picture: posters and ratings in
// order, as a 3:4 Post or a Pin. Also loads and draws posters for the other pictures.
import {
  HEADING, MONO, TITLE_SERIF, WIDTH,
  PosterError, box, drawFooter, loadAssets, newCanvas, pictureColours, spacedText, text,
} from './shareImage'
import { frame, sendSized } from './shareSizes'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 8

// Posters already loaded for a picture, so sharing again needs no download
const loaded = new Map()
const POSTER_WAIT = 8000 // how long one try may take
const POSTER_TRIES = 2 // a slow or dropped download gets one more go

function tryPoster(url, wait) {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = setTimeout(() => resolve(null), wait)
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
// size is TMDB's width in pixels: ask for more where a poster is drawn large.
// An image the picture can do without can ask for fewer or shorter tries.
export async function loadPoster(path, size = 'w342', { tries = POSTER_TRIES, wait = POSTER_WAIT } = {}) {
  if (!path) return null
  const url = `https://image.tmdb.org/t/p/${size}${path}?share`
  if (loaded.has(url)) return loaded.get(url)
  for (let i = 0; i < tries; i += 1) {
    const img = await tryPoster(url, wait)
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

// How many posters go in each row
export const ROWS = {
  1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2],
  6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3],
}

async function draw({ worst, kicker, rows }, size) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    // text must be measured in its own font
    loadAssets()
      .then(() => document.fonts.load(`700 12px ${HEADING}`))
      .catch(() => {}),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(size.height)
  // the Post sits closer to its edges and packs its lines, for bigger posters.
  // A Pin has height to spare, so its heading and lines are bigger.
  const post = size.id === 'post'
  const { top, bottom } = post ? { top: 18, bottom: size.height - 36 } : frame(size)

  // what the list is, small and spaced, over the headline, both centred
  spacedText(ctx, kicker.toUpperCase(), WIDTH / 2, top + 6, `700 ${post ? 9.5 : 11.5}px ${HEADING}`, worst ? c.worst : c.best, 2.2)
  text(ctx, worst ? 'Hall of Shame' : 'Hall of Fame', WIDTH / 2, top + (post ? 30 : 36), `${post ? 30 : 38}px ${TITLE_SERIF}`, c.text, 'center')

  const listTop = top + (post ? 52 : 72) // below the headline
  const counts = ROWS[rows.length]
  // one or two posters are sized as if in a row of three, not blown up
  const across = rows.length < 3 ? 3 : Math.max(...counts)
  // series get more room around their posters
  const series = rows.some((r) => r.seasons)
  const gap = series ? 14 : GAP
  const rowGap = post ? GAP : 16
  const ratingH = post ? 13 : 20
  const seasonsH = post ? 11 : 13
  const below = series ? ratingH + seasonsH : ratingH
  // the largest poster that fits both across and down
  const width = Math.min(
    (INNER - gap * (across - 1)) / across,
    ((bottom - listTop - rowGap * (counts.length - 1)) / counts.length - below) / 1.5,
  )
  const height = width * 1.5
  const cell = height + below
  // any spare height is shared above and below the posters
  let y = listTop + (bottom - listTop - counts.length * cell - (counts.length - 1) * rowGap) / 2

  let i = 0
  for (const count of counts) {
    let x = (WIDTH - count * width - (count - 1) * gap) / 2
    for (let n = 0; n < count; n += 1) {
      poster(ctx, posters[i], x, y, width, height)
      text(ctx, rows[i].rating, x + width / 2, y + height + (post ? 8 : 11), `700 ${post ? 11 : 13}px ${MONO}`, rows[i].colour, 'center')
      if (rows[i].seasons) {
        text(ctx, rows[i].seasons, x + width / 2, y + height + (post ? 19 : 26), `600 10px ${MONO}`, c.muted, 'center')
      }
      x += width + gap
      i += 1
    }
    y += cell + rowGap
  }

  drawFooter(ctx, size.height)
  return canvas
}

// fileName has no ending. Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ fileName, ...list }) {
  return sendSized({
    draw: (size) => draw(list, size),
    name: () => fileName,
  })
}

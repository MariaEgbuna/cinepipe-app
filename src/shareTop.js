// The best or worst movies or series as a picture: posters and ratings in
// order, in two sizes. Also loads and draws posters for the other pictures.
import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  PosterError, box, drawFooter, fit, loadAssets, newCanvas, pictureColours, spacedText, text,
} from './shareImage'
import { frame, sendSized } from './shareSizes'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 8
const RATING_H = 18 // the rating under each poster
const SEASONS_H = 13 // and the season numbers under that, for series

// How many titles go in the picture. The worst series stop at 5.
export function shareRows(type, worst) {
  return type === 'series' && worst ? 5 : 10
}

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

// The season numbers on a poster: dark on white, so they are hard to miss.
// The thin dark edge keeps the label apart from a pale poster.
export function seasonTag(ctx, string, x, y, maxWidth) {
  // smaller lettering on a narrow poster, so the numbers stay whole
  let size = 11
  ctx.font = `700 ${size}px ${BODY}`
  while (size > 8 && ctx.measureText(string).width > maxWidth - 6) {
    size -= 0.5
    ctx.font = `700 ${size}px ${BODY}`
  }
  const label = fit(ctx, string, maxWidth - 6)
  const w = ctx.measureText(label).width + 6
  box(ctx, x, y, w, 17, '#ffffff', 4)
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  text(ctx, label, x + 3, y + 9, `700 ${size}px ${BODY}`, '#111111')
}

// How many posters go in each row. Ten are two rows of five on a Post,
// and three, four, three on a Pin; fewer go three to a row.
function rowsFor(count, size) {
  if (count === 10) return size.id === 'post' ? [5, 5] : [3, 4, 3]
  const across = count === 4 ? 2 : 3
  const rows = []
  for (let left = count; left > 0; left -= across) rows.push(Math.min(across, left))
  return rows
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
  const { top, bottom } = frame(size)

  // what the list is, small and spaced, over the headline, both centred
  spacedText(ctx, kicker.toUpperCase(), WIDTH / 2, top + 6, `700 9.5px ${HEADING}`, worst ? c.worst : c.best, 2.2)
  text(ctx, worst ? 'Hall of Shame' : 'Hall of Fame', WIDTH / 2, top + 30, `30px ${TITLE_SERIF}`, c.text, 'center')

  const listTop = top + 66 // below the headline
  const counts = rowsFor(rows.length, size)
  const across = Math.max(...counts)
  // series get more room around their posters
  const series = rows.some((r) => r.seasons)
  const gap = series ? 14 : GAP
  const rowGap = !series ? GAP : size.id === 'post' ? 28 : 18
  const below = series ? RATING_H + SEASONS_H : RATING_H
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
      text(ctx, rows[i].rating, x + width / 2, y + height + 11, `700 11px ${MONO}`, rows[i].colour, 'center')
      if (rows[i].seasons) {
        text(ctx, rows[i].seasons, x + width / 2, y + height + 24, `600 10px ${MONO}`, c.muted, 'center')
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

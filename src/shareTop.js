import {
  BODY, HEADING, HEIGHT, MONO, WIDTH,
  PosterError, box, drawLogo, loadFonts, newCanvas, pictureColours, sendPicture, text, wrap,
} from './shareImage'

const PAD = 20
const TOP = 32
const LIST_TOP = TOP + 56 // below the logo and headline
const LIST_BOTTOM = HEIGHT - 42 // above the TMDB line

// How many titles go in the picture. Every one gets the same size poster, so
// five series have more room each than ten movies.
export const SHARE_ROWS = { movie: 10, series: 5 }

// for each kind of list: poster width and text sizes
const LAYOUT = {
  movie: { posterW: 29, title: 12.5, review: 9.5, rating: 12.5 },
  series: { posterW: 58, title: 15, review: 11, rating: 16 },
}
const MIN_REVIEW = 6.5 // the smallest a review is shrunk to
const MIN_GAP = 2 // between rows
const MAX_GAP = 24 // so a short list does not drift apart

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
export async function loadPoster(path) {
  if (!path) return null
  if (loaded.has(path)) return loaded.get(path)
  const url = `https://image.tmdb.org/t/p/w342${path}?share`
  for (let i = 0; i < POSTER_TRIES; i += 1) {
    const img = await tryPoster(url)
    if (img) {
      loaded.set(path, img)
      return img
    }
  }
  throw new PosterError(`The poster ${path} did not load`)
}

export function poster(ctx, img, x, y, w, h) {
  if (img) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 4)
    ctx.clip()
    ctx.drawImage(img, x, y, w, h)
    ctx.restore()
  } else {
    box(ctx, x, y, w, h, pictureColours().placeholder)
  }
}

// The lines of one row's title, seasons and review, and the height they need.
// Nothing is cut unless a row is given a limit on its review lines.
function measure(ctx, row, width, size, reviewSize, maxLines = Infinity) {
  const c = pictureColours()
  const lines = []
  const add = (string, font, colour, height) =>
    lines.push({ string, font, colour, height, x: 0 })

  const titleFont = `700 ${size.title}px ${HEADING}`
  ctx.font = titleFont
  wrap(ctx, row.name, width, Infinity).forEach((t) =>
    add(t, titleFont, c.text, size.title + 2.5),
  )

  // the seasons go after the title if there is room, or else under it
  if (row.seasons) {
    const last = lines.at(-1)
    const used = ctx.measureText(last.string).width + 6
    const font = `${size.review}px ${MONO}`
    ctx.font = font
    if (used + ctx.measureText(row.seasons).width <= width) {
      last.seasons = { string: row.seasons, font, x: used }
    } else {
      wrap(ctx, row.seasons, width, Infinity).forEach((t) =>
        add(t, font, c.faint, size.review + 2.5),
      )
    }
  }

  const review = row.review?.replace(/\s+/g, ' ').trim()
  if (review) {
    const font = `${reviewSize}px ${BODY}`
    ctx.font = font
    wrap(ctx, review, width, maxLines).forEach((t) =>
      add(t, font, c.muted, reviewSize + 2.5),
    )
  }

  const textHeight = lines.reduce((sum, l) => sum + l.height, 0)
  return { lines, textHeight, height: Math.max(size.posterW * 1.5, textHeight) }
}

// Fits every row into the list. Reviews are shown whole, shrinking a little
// if they have to. Only if they are still too long at the smallest size are
// the longest ones cut short.
function layOut(ctx, rows, width, size) {
  const room = LIST_BOTTOM - LIST_TOP - MIN_GAP * (rows.length - 1)
  const all = (reviewSize, maxLines) =>
    rows.map((r) => measure(ctx, r, width, size, reviewSize, maxLines))
  const fits = (list) => list.reduce((sum, r) => sum + r.height, 0) <= room

  let reviewSize = size.review
  let list = all(reviewSize)
  while (!fits(list) && reviewSize > MIN_REVIEW) {
    reviewSize -= 0.5
    list = all(reviewSize)
  }
  for (let max = 20; !fits(list) && max > 0; max -= 1) list = all(reviewSize, max)
  return list
}

async function draw({ type, worst, kicker, rows }) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    // the reviews must be measured in their own font
    loadFonts()
      .then(() => document.fonts.load(`700 12px ${HEADING}`))
      .catch(() => {}),
  ])
  const size = LAYOUT[type]
  const c = pictureColours()
  const { canvas, ctx } = newCanvas()

  // the logo, with what the list is beside it
  drawLogo(ctx, PAD, TOP, 44)
  const headX = PAD + 56
  text(ctx, kicker.toUpperCase().split('').join('\u200a'), headX, TOP + 8, `600 10px ${MONO}`, worst ? c.worst : c.best)
  text(ctx, worst ? 'Hall of Shame' : 'Hall of Fame', headX, TOP + 30, `800 28px ${HEADING}`, c.text)

  const posterH = size.posterW * 1.5
  const posterX = PAD + 24
  const textX = posterX + size.posterW + 9
  // leave room on the right for the widest rating, "10.0"
  const textWidth = WIDTH - PAD - size.rating * 2.5 - 9 - textX

  const list = layOut(ctx, rows, textWidth, size)
  const spare = LIST_BOTTOM - LIST_TOP - list.reduce((sum, r) => sum + r.height, 0)
  const gap = Math.min(MAX_GAP, spare / Math.max(1, rows.length - 1))

  let y = LIST_TOP
  rows.forEach((row, i) => {
    const { lines, height, textHeight } = list[i]
    const middle = y + height / 2
    text(ctx, String(i + 1), PAD, middle, `600 11px ${MONO}`, c.faint)
    poster(ctx, posters[i], posterX, middle - posterH / 2, size.posterW, posterH)

    let top = middle - textHeight / 2
    for (const line of lines) {
      const at = top + line.height / 2
      text(ctx, line.string, textX, at, line.font, line.colour)
      if (line.seasons) {
        text(ctx, line.seasons.string, textX + line.seasons.x, at, line.seasons.font, c.faint)
      }
      top += line.height
    }

    text(ctx, row.rating, WIDTH - PAD, middle, `700 ${size.rating}px ${MONO}`, row.colour, 'right')
    y += height + gap
  })

  text(ctx, 'Posters from TMDB', WIDTH - PAD, HEIGHT - 28, `8px ${BODY}`, c.faint, 'right')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ fileName, ...list }) {
  return sendPicture(await draw(list), fileName)
}
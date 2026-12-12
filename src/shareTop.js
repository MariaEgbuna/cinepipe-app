import {
  BODY, HEADING, MONO, SAFE_BOTTOM, SAFE_TOP, WIDTH,
  box, drawLogo, fit, loadFonts, newCanvas, sendPicture, text, wrap,
} from './shareImage'

const PAD = 22
const ROWS_TOP = SAFE_TOP + 92 // below the logo, the small line and the headline

// How many titles go in the picture. Every one gets the same size poster and
// row, so five series have more room each than ten movies.
export const SHARE_ROWS = { movie: 10, series: 5 }

// for each kind of list: the row height, poster size, text sizes and how many
// lines of review fit
const LAYOUT = {
  movie: { row: 37, posterW: 22, title: 11.5, review: 8, reviewLines: 2, rating: 12 },
  series: { row: 74, posterW: 44, title: 14, review: 9.5, reviewLines: 3, rating: 16 },
}

// A poster that can be drawn into a picture, or null if it will not load.
// The '?share' keeps the browser from reusing the copy already on screen,
// which was not loaded with permission to draw it.
export function loadPoster(path) {
  if (!path) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    const done = (result) => {
      clearTimeout(timer)
      resolve(result)
    }
    // don't keep the share button waiting on a slow poster
    const timer = setTimeout(() => done(null), 4000)
    img.crossOrigin = 'anonymous'
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = `https://image.tmdb.org/t/p/w342${path}?share`
  })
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
    box(ctx, x, y, w, h, '#27272a')
  }
}

// The title (with its seasons) and the review under it, centred in the row
function words(ctx, row, x, middle, width, size) {
  const seasonsFont = `${size.review}px ${MONO}`
  ctx.font = seasonsFont
  const seasons = row.seasons ? fit(ctx, row.seasons, width * 0.3) : ''
  const seasonsWidth = seasons ? ctx.measureText(seasons).width + 6 : 0

  const titleFont = `700 ${size.title}px ${HEADING}`
  ctx.font = titleFont
  const name = fit(ctx, row.name, width - seasonsWidth)
  const nameWidth = ctx.measureText(name).width

  const reviewFont = `${size.review}px ${BODY}`
  ctx.font = reviewFont
  const review = row.review?.replace(/\s+/g, ' ').trim()
  const lines = review ? wrap(ctx, review, width, size.reviewLines) : []

  const titleHeight = size.title + 2
  const lineHeight = size.review + 2
  const top = middle - (titleHeight + lines.length * lineHeight) / 2
  const titleMiddle = top + titleHeight / 2

  text(ctx, name, x, titleMiddle, titleFont, '#f4f4f5')
  if (seasons) text(ctx, seasons, x + nameWidth + 6, titleMiddle, seasonsFont, '#71717a')
  lines.forEach((line, n) =>
    text(ctx, line, x, top + titleHeight + (n + 0.5) * lineHeight, reviewFont, '#a1a1aa'),
  )
}

async function draw({ type, worst, kicker, rows }) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    loadFonts(),
  ])
  const size = LAYOUT[type]
  const { canvas, ctx } = newCanvas()

  drawLogo(ctx, PAD, SAFE_TOP, 26)
  text(ctx, 'cinepipe', PAD + 34, SAFE_TOP + 13, `800 14px ${HEADING}`, '#f4f4f5')
  text(ctx, kicker.toUpperCase().split('').join('\u200a'), PAD, SAFE_TOP + 43, `600 10px ${MONO}`, worst ? '#fb7b7b' : '#ffc72c')
  text(ctx, worst ? 'Hall of Shame' : 'Hall of Fame', PAD, SAFE_TOP + 69, `800 32px ${HEADING}`, '#f4f4f5')

  const posterH = size.posterW * 1.5
  const posterX = PAD + 20
  const textX = posterX + size.posterW + 9
  // leave room on the right for the widest rating, "10.0"
  const textWidth = WIDTH - PAD - size.rating * 3 - textX

  rows.forEach((row, i) => {
    const middle = ROWS_TOP + i * size.row + size.row / 2
    text(ctx, String(i + 1), PAD, middle, `600 11px ${MONO}`, '#71717a')
    poster(ctx, posters[i], posterX, middle - posterH / 2, size.posterW, posterH)
    words(ctx, row, textX, middle, textWidth, size)
    text(ctx, row.rating, WIDTH - PAD, middle, `700 ${size.rating}px ${MONO}`, row.colour, 'right')
  })

  text(ctx, 'Posters from TMDB', WIDTH - PAD, SAFE_BOTTOM - 4, `8px ${BODY}`, '#71717a', 'right')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ fileName, ...list }) {
  return sendPicture(await draw(list), fileName)
}

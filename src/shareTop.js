// Draws your top or bottom 10 as a picture: the best one large, the next two
// side by side, then the rest as a list.

import {
  BODY, HEADING, MONO, WIDTH,
  box, drawBrand, fit, loadFonts, newCanvas, sendPicture, text, wrap,
} from './shareImage'

const PAD = 22
const HEAD = 92
const SMALL_ROW = 38

// A poster that can be drawn into a picture, or null if it will not load.
// The '?share' keeps the browser from reusing the copy already on screen,
// which was not loaded with permission to draw it.
function loadPoster(path) {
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

function poster(ctx, img, x, y, w, h) {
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

function chip(ctx, row, right, middle) {
  box(ctx, right - 38, middle - 10, 38, 20, row.colour)
  text(ctx, row.rating, right - 19, middle + 1, `600 12px ${MONO}`, '#111111', 'center')
}

// the name, then the seasons, centred on the given height
function nameLines(ctx, row, x, middle, width, size, maxLines) {
  ctx.font = `600 ${size}px ${HEADING}`
  const lines = wrap(ctx, row.name, width, maxLines).map((t) => ({
    t,
    font: `600 ${size}px ${HEADING}`,
    colour: '#f4f4f5',
  }))
  ctx.font = `10px ${MONO}`
  if (row.seasons) {
    wrap(ctx, row.seasons, width, 1).forEach((t) =>
      lines.push({ t, font: `10px ${MONO}`, colour: '#a1a1aa' }),
    )
  }
  const gap = size + 3
  lines.forEach((line, n) =>
    text(ctx, line.t, x, middle + (n - (lines.length - 1) / 2) * gap, line.font, line.colour),
  )
}

async function draw(heading, rows) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    loadFonts(),
  ])
  const [first, ...rest] = rows
  const pair = rest.slice(0, 2)
  const list = rest.slice(2)

  const FIRST_H = 198
  const PAIR_H = 93
  const height =
    HEAD + FIRST_H + (pair.length ? PAIR_H + 20 : 0) + list.length * SMALL_ROW + 20 + 40
  const { canvas, ctx } = newCanvas(height)

  drawBrand(ctx, PAD, 40)
  text(ctx, heading, PAD, 68, `14px ${BODY}`, '#a1a1aa')

  // the best one, large
  let y = HEAD
  poster(ctx, posters[0], PAD, y, 132, FIRST_H)
  const textX = PAD + 132 + 16
  const textWidth = WIDTH - PAD - textX
  text(ctx, '1', textX, y + 28, `800 40px ${HEADING}`, '#ffd23f')
  nameLines(ctx, first, textX, y + 98, textWidth, 16, 3)
  chip(ctx, first, textX + 38, y + FIRST_H - 14)
  y += FIRST_H + 20

  // the next two, side by side
  pair.forEach((row, i) => {
    const x = PAD + i * 158
    poster(ctx, posters[i + 1], x, y, 62, PAIR_H)
    text(ctx, String(i + 2), x + 72, y + 12, `600 12px ${MONO}`, '#a1a1aa')
    nameLines(ctx, row, x + 72, y + 46, 82, 12, 2)
    chip(ctx, row, x + 72 + 38, y + PAIR_H - 12)
  })
  if (pair.length) y += PAIR_H + 20

  // the rest as a list
  list.forEach((row, i) => {
    const top = y + i * SMALL_ROW
    const middle = top + 17
    text(ctx, String(i + 4), PAD, middle, `12px ${MONO}`, '#a1a1aa')
    poster(ctx, posters[i + 3], 46, top, 22, 33)
    ctx.font = `600 12px ${HEADING}`
    text(ctx, fit(ctx, row.name, 206), 78, middle, `600 12px ${HEADING}`, '#f4f4f5')
    chip(ctx, row, WIDTH - PAD, middle)
  })

  text(ctx, 'CinePipe', PAD, height - 18, `800 11px ${HEADING}`, '#a1a1aa')
  text(ctx, 'Posters from TMDB', WIDTH - PAD, height - 18, `9px ${BODY}`, '#71717a', 'right')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ heading, rows, fileName }) {
  return sendPicture(await draw(heading, rows), fileName)
}

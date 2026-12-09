// Draws a year in review as a picture: the hours, three tiles, the average
// rating and the months.

import {
  BODY, HEADING, MONO, WIDTH,
  box, drawBrand, loadFonts, newCanvas, sendPicture, text,
} from './shareImage'

const PAD = 22
const HEIGHT = 560
const LETTERS = 'JFMAMJJASOND'

// s is the summary from YearReview. colours are the tile colours.
async function draw(year, s, colours) {
  await loadFonts()
  const { canvas, ctx } = newCanvas(HEIGHT)
  const inner = WIDTH - PAD * 2

  drawBrand(ctx, PAD, 40)
  text(ctx, `${year} in review`, PAD, 68, `14px ${BODY}`, '#a1a1aa')

  box(ctx, PAD, 92, inner, 120, '#18181b', 8)
  text(ctx, String(s.hours), WIDTH / 2, 144, `800 52px ${HEADING}`, '#ffd23f', 'center')
  text(ctx, 'hours watched', WIDTH / 2, 190, `13px ${BODY}`, '#a1a1aa', 'center')

  // three tiles
  const tile = (inner - 16) / 3
  ;[
    ['Movies', s.movies],
    ['Series', s.series],
    ['Rewatches', s.rewatches],
  ].forEach(([label, n], i) => {
    const x = PAD + i * (tile + 8)
    box(ctx, x, 228, tile, 84, colours[i], 8)
    text(ctx, String(n), x + tile / 2, 258, `800 28px ${HEADING}`, '#111111', 'center')
    text(ctx, label, x + tile / 2, 291, `600 12px ${HEADING}`, '#111111', 'center')
  })

  // average rating
  box(ctx, PAD, 328, inner, 74, '#18181b', 8)
  text(ctx, 'Average rating', PAD + 14, 350, `13px ${BODY}`, '#a1a1aa')
  const average = s.average === null ? '-' : s.average.toFixed(1)
  text(ctx, average, WIDTH - PAD - 14, 350, `600 16px ${MONO}`, '#f4f4f5', 'right')
  box(ctx, PAD + 14, 376, inner - 28, 6, '#303036', 3)
  if (s.average !== null) {
    box(ctx, PAD + 14, 376, ((inner - 28) * s.average) / 10, 6, '#ffd23f', 3)
  }

  // the months
  box(ctx, PAD, 418, inner, 114, '#18181b', 8)
  const busy = s.busiest.length ? `${s.busiest.join(', ')} (${s.busiestCount})` : '-'
  text(ctx, 'Busiest month', PAD + 14, 440, `13px ${BODY}`, '#a1a1aa')
  text(ctx, busy, WIDTH - PAD - 14, 440, `600 12px ${HEADING}`, '#f4f4f5', 'right')
  const step = (inner - 28) / 12
  s.months.forEach((n, i) => {
    const h = s.busiestCount ? Math.max(3, (n / s.busiestCount) * 34) : 3
    const x = PAD + 14 + i * step
    box(ctx, x + 2, 504 - h - 14, step - 4, h, n === s.busiestCount && n > 0 ? '#ffd23f' : '#3a3a44', 2)
    text(ctx, LETTERS[i], x + step / 2, 504, `10px ${MONO}`, '#a1a1aa', 'center')
  })

  text(ctx, 'CinePipe', PAD, HEIGHT - 14, `800 11px ${HEADING}`, '#a1a1aa')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendPicture(await draw(year, summary, colours), `cinepipe-${year}.png`)
}

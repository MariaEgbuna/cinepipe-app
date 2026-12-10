// Draws a year in review as a picture: the hours, two tiles, the rewatch
// line, the average rating and the months as stacked bars.

import {
  BODY, HEADING, MONO, WIDTH,
  box, drawBrand, loadFonts, newCanvas, sendPicture, text,
} from './shareImage'

const PAD = 22
const HEIGHT = 636 // without the rewatch box
const LETTERS = 'JFMAMJJASOND'
const LINE = 20 // height of one line of text in the rewatch box
const GAP = 16 // space between the rewatch box and the rating box
const BAR = 60 // height of the busiest month's bar

// The rewatch line in parts, leaving out a part that is 0.
// Movie rewatches count watches and series count shows, like the tiles.
export function rewatchParts(s) {
  return [
    { n: s.movieRewatches, words: s.movieRewatches === 1 ? 'movie rewatch' : 'movie rewatches' },
    { n: s.seriesRewatched, words: 'series rewatched' },
  ].filter((part) => part.n > 0)
}

// The busiest month's split as pieces of text, e.g.
// "20 movies · 25 seasons (12 shows)". A piece with a tone is a number,
// coloured like its part of the bars. A part that is 0 is left out.
export function splitPieces({ movies, seasons, shows }) {
  const pieces = []
  if (movies > 0) {
    pieces.push({ text: String(movies), tone: 'movies' })
    pieces.push({ text: movies === 1 ? ' movie' : ' movies' })
  }
  if (seasons > 0) {
    if (movies > 0) pieces.push({ text: ' \u00b7 ' })
    pieces.push({ text: String(seasons), tone: 'seasons' })
    pieces.push({
      text: ` ${seasons === 1 ? 'season' : 'seasons'} (${shows} ${shows === 1 ? 'show' : 'shows'})`,
    })
  }
  return pieces
}

const PLAIN_FONT = `13px ${BODY}`
const PINK_FONT = `600 13px ${BODY}`

// Splits the rewatch sentence into pieces, each marked pink (a number) or
// plain, and returns them as lines. It is one line when it fits in `width`,
// otherwise it breaks after "and", so each part keeps its number and words.
function rewatchLines(ctx, parts, width) {
  if (!parts.length) return []
  const pieces = (part) => [
    { string: String(part.n), pink: true },
    { string: ` ${part.words}`, pink: false },
  ]
  const first = [{ string: 'Including ', pink: false }, ...pieces(parts[0])]
  if (parts.length === 1) return [first]

  const rest = pieces(parts[1])
  const whole = [...first, { string: ' and ', pink: false }, ...rest]
  // total width of a line, measuring each piece in its own font
  const measure = (line) =>
    line.reduce((sum, p) => {
      ctx.font = p.pink ? PINK_FONT : PLAIN_FONT
      return sum + ctx.measureText(p.string).width
    }, 0)
  if (measure(whole) <= width) return [whole]
  return [[...first, { string: ' and', pink: false }], rest]
}

// s is the summary from YearReview. colours are the tile colours,
// then the pink for the rewatch numbers.
async function draw(year, s, colours) {
  await loadFonts()
  const parts = rewatchParts(s)
  const inner = WIDTH - PAD * 2
  // measuring text needs a canvas, so measure on a small spare one first
  const lines = rewatchLines(newCanvas(1).ctx, parts, inner - 28)
  // the box is one line taller for each line of text; with no rewatches
  // there is no box and nothing below it moves down
  const boxHeight = LINE * (lines.length + 1)
  const extra = lines.length ? boxHeight + GAP : 0
  const { canvas, ctx } = newCanvas(HEIGHT + extra)

  drawBrand(ctx, PAD, 40)
  text(ctx, `${year} in review`, PAD, 68, `14px ${BODY}`, '#a1a1aa')

  box(ctx, PAD, 92, inner, 120, '#18181b', 8)
  text(ctx, String(s.hours), WIDTH / 2, 144, `800 52px ${HEADING}`, '#ffd23f', 'center')
  text(ctx, 'hours watched', WIDTH / 2, 190, `13px ${BODY}`, '#a1a1aa', 'center')

  // two tiles
  const tile = (inner - 8) / 2
  ;[
    ['Movies', s.movies],
    ['Series', s.series],
  ].forEach(([label, n], i) => {
    const x = PAD + i * (tile + 8)
    box(ctx, x, 228, tile, 84, colours[i], 8)
    text(ctx, String(n), x + tile / 2, 258, `800 28px ${HEADING}`, '#111111', 'center')
    text(ctx, label, x + tile / 2, 291, `600 12px ${HEADING}`, '#111111', 'center')
  })

  // the rewatch line, drawn piece by piece so the numbers can be pink
  if (lines.length) {
    box(ctx, PAD, 328, inner, boxHeight, '#18181b', 8)
    lines.forEach((line, row) => {
      let x = PAD + 14
      const y = 328 + LINE + row * LINE
      for (const p of line) {
        text(ctx, p.string, x, y, p.pink ? PINK_FONT : PLAIN_FONT, p.pink ? colours[2] : '#a1a1aa')
        x += ctx.measureText(p.string).width
      }
    })
  }

  // average rating (moved down by `extra` when the rewatch line is there)
  const r = 328 + extra
  box(ctx, PAD, r, inner, 74, '#18181b', 8)
  text(ctx, 'Average rating', PAD + 14, r + 22, `13px ${BODY}`, '#a1a1aa')
  const average = s.average === null ? '-' : s.average.toFixed(1)
  text(ctx, average, WIDTH - PAD - 14, r + 22, `600 16px ${MONO}`, '#f4f4f5', 'right')
  box(ctx, PAD + 14, r + 48, inner - 28, 6, '#303036', 3)
  if (s.average !== null) {
    box(ctx, PAD + 14, r + 48, ((inner - 28) * s.average) / 10, 6, '#ffd23f', 3)
  }

  // the months (also moved down by `extra`)
  const m = 418 + extra
  box(ctx, PAD, m, inner, 190, '#18181b', 8)
  const busy = s.busiest.length ? `${s.busiest.join(', ')} (${s.busiestCount})` : '-'
  text(ctx, 'Busiest month', PAD + 14, m + 22, `13px ${BODY}`, '#a1a1aa')
  text(ctx, busy, WIDTH - PAD - 14, m + 22, `600 12px ${HEADING}`, '#f4f4f5', 'right')

  // one stacked bar per month: movies (blue) at the bottom, seasons (yellow) above
  const step = (inner - 28) / 12
  const letters = m + 114 // the row the month letters sit on
  const bottom = letters - 14 // where every bar starts
  const part = (n) => Math.max(2, (n / s.busiestCount) * BAR)
  s.months.forEach((month, i) => {
    const x = PAD + 14 + i * step + 2
    const w = step - 4
    let top = bottom
    if (month.movies + month.seasons === 0) {
      box(ctx, x, bottom - 3, w, 3, '#3a3a44', 2) // nothing finished: a thin grey line
    }
    if (month.movies > 0) {
      const h = part(month.movies)
      box(ctx, x, top - h, w, h, colours[0], 2)
      top -= h + 1 // 1px gap between the two parts
    }
    if (month.seasons > 0) {
      const h = part(month.seasons)
      box(ctx, x, top - h, w, h, colours[1], 2)
    }
    text(ctx, LETTERS[i], x - 2 + step / 2, letters, `10px ${MONO}`, '#a1a1aa', 'center')
  })

  // the colour key
  const legend = m + 136
  let lx = PAD + 14
  for (const [label, colour] of [['Movies', colours[0]], ['Seasons', colours[1]]]) {
    box(ctx, lx, legend - 4, 8, 8, colour, 2)
    text(ctx, label, lx + 13, legend, `11px ${BODY}`, '#a1a1aa')
    lx += 13 + ctx.measureText(label).width + 14
  }

  // the busiest month's split under a thin divider, numbers in their bar colours
  if (s.busiestSplit) {
    box(ctx, PAD + 14, m + 154, inner - 28, 1, '#2a2a2f', 0)
    let x = PAD + 14
    for (const piece of splitPieces(s.busiestSplit)) {
      const colour =
        piece.tone === 'movies' ? colours[0] : piece.tone === 'seasons' ? colours[1] : '#a1a1aa'
      text(ctx, piece.text, x, m + 172, piece.tone ? `600 12px ${BODY}` : `12px ${BODY}`, colour)
      x += ctx.measureText(piece.text).width
    }
  }

  text(ctx, 'CinePipe', PAD, HEIGHT + extra - 14, `800 11px ${HEADING}`, '#a1a1aa')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendPicture(await draw(year, summary, colours), `cinepipe-${year}.png`)
}
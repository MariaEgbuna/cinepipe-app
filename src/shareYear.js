// Draws a year in review as a tall picture to post: the hours, two tiles,
// rewatches and the average rating, the favorites of the year and the months.
// It is always 360 x 640 (9:16), so at 3x it is 1080 x 1920, the size of a story.

import {
  BODY, HEADING, MONO, WIDTH,
  box, drawLogo, fit, loadFonts, newCanvas, sendPicture, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'

const HEIGHT = 640
const PAD = 18
const GAP = 8
const FOOT = 38 // room for the footer line under the last card
const CARD = '#18181b'
const MUTED = '#a1a1aa'
const FAVS_HEIGHT = 102
const LETTERS = 'JFMAMJJASOND'

// The rewatch line on the page, in parts, leaving out a part that is 0.
// Movie rewatches count watches and series count shows, like the tiles.
export function rewatchParts(s) {
  return [
    { n: s.movieRewatches, words: s.movieRewatches === 1 ? 'movie rewatch' : 'movie rewatches' },
    { n: s.seriesRewatched, words: 'series rewatched' },
  ].filter((part) => part.n > 0)
}

// The rewatch box in the picture: the total, then what it is made of, e.g.
// 50 and "(30 movies, 20 series)". With only one kind there is nothing to
// split, so the detail is just its name.
function rewatchText(s) {
  const movies = s.movieRewatches
  const series = s.seriesRewatched
  const movieWord = movies === 1 ? 'movie' : 'movies'
  let detail = ''
  if (movies > 0 && series > 0) detail = `(${movies} ${movieWord}, ${series} series)`
  else if (movies > 0) detail = movieWord
  else if (series > 0) detail = 'series'
  return { total: movies + series, detail }
}

// The busiest month's split as pieces of text, e.g.
// "20 movies · 25 seasons (12 series)". A piece with a tone is a number,
// coloured like its part of the bars. A part that is 0 is left out.
export function splitPieces({ movies, seasons, series }) {
  const pieces = []
  if (movies > 0) {
    pieces.push({ text: String(movies), tone: 'movies' })
    pieces.push({ text: movies === 1 ? ' movie' : ' movies' })
  }
  if (seasons > 0) {
    if (movies > 0) pieces.push({ text: ' · ' })
    pieces.push({ text: String(seasons), tone: 'seasons' })
    pieces.push({ text: ` ${seasons === 1 ? 'season' : 'seasons'} (${series} series)` })
  }
  return pieces
}

// s is the summary from YearReview. colours are the movie blue, then the
// series yellow.
async function draw(year, s, colours) {
  const [posters] = await Promise.all([
    Promise.all(s.favourites.map((f) => loadPoster(f.poster))),
    // the big numbers use a weight that loadFonts does not ask for
    loadFonts()
      .then(() => document.fonts.load(`500 44px ${MONO}`))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas(HEIGHT)
  const inner = WIDTH - PAD * 2
  const half = (inner - GAP) / 2
  const hasFavs = s.favourites.length > 0

  // the cards from the top down. With no favorites that card is left out and
  // the months take its room, so the picture is always the same size.
  const hoursY = 66
  const tilesY = hoursY + 96 + 10
  const pairY = tilesY + 62 + GAP
  const favsY = pairY + 78 + GAP
  const busyY = hasFavs ? favsY + FAVS_HEIGHT + GAP : favsY
  const busyHeight = HEIGHT - FOOT - busyY
  const bar = busyHeight - 92 // height of the busiest month's bar

  drawLogo(ctx, PAD, 18, 30)
  text(ctx, `${year} in review`, PAD + 40, 33, `700 16px ${HEADING}`, '#f4f4f5')

  // the hours
  box(ctx, PAD, hoursY, inner, 96, CARD, 8)
  text(ctx, s.hours.toLocaleString('en-GB'), WIDTH / 2, hoursY + 40, `500 44px ${MONO}`, colours[1], 'center')
  text(ctx, 'hours watched', WIDTH / 2, hoursY + 78, `13px ${BODY}`, MUTED, 'center')

  // the two tiles
  ;[
    ['Movies', s.movies],
    ['Series', s.series],
  ].forEach(([label, n], i) => {
    const x = PAD + i * (half + GAP)
    box(ctx, x, tilesY, half, 62, colours[i], 8)
    text(ctx, String(n), x + half / 2, tilesY + 27, `500 24px ${MONO}`, '#111111', 'center')
    text(ctx, label, x + half / 2, tilesY + 49, `600 12px ${HEADING}`, '#111111', 'center')
  })

  // rewatches and the average rating, side by side
  const rewatches = rewatchText(s)
  box(ctx, PAD, pairY, half, 78, CARD, 8)
  text(ctx, 'Rewatches', PAD + 12, pairY + 19, `12px ${BODY}`, MUTED)
  text(ctx, String(rewatches.total), PAD + 12, pairY + 44, `600 17px ${MONO}`, '#f4f4f5')
  text(ctx, rewatches.detail, PAD + 12, pairY + 64, `11px ${BODY}`, MUTED)

  const ratingX = PAD + half + GAP
  box(ctx, ratingX, pairY, half, 78, CARD, 8)
  text(ctx, 'Avg rating', ratingX + 12, pairY + 19, `12px ${BODY}`, MUTED)
  text(ctx, s.average === null ? '-' : s.average.toFixed(1), ratingX + 12, pairY + 44, `600 17px ${MONO}`, '#f4f4f5')
  box(ctx, ratingX + 12, pairY + 58, half - 24, 6, '#303036', 3)
  if (s.average !== null) {
    box(ctx, ratingX + 12, pairY + 58, ((half - 24) * s.average) / 10, 6, colours[1], 3)
  }

  // the best movie and the best series, each with its poster
  if (hasFavs) {
    const column = (inner - 24) / 2
    box(ctx, PAD, favsY, inner, FAVS_HEIGHT, CARD, 8)
    text(ctx, 'Favorites of the year', PAD + 12, favsY + 19, `12px ${BODY}`, MUTED)
    s.favourites.forEach((f, i) => {
      const x = PAD + 12 + i * column
      const textX = x + 36 + 9
      poster(ctx, posters[i], x, favsY + 32, 36, 54)
      text(ctx, f.type === 'movie' ? 'Movie' : 'Series', textX, favsY + 38, `11px ${BODY}`, f.type === 'movie' ? colours[0] : colours[1])
      ctx.font = `600 12px ${HEADING}`
      const lines = wrap(ctx, f.name, column - 45 - 6, 2)
      lines.forEach((line, n) =>
        text(ctx, line, textX, favsY + 54 + n * 14, `600 12px ${HEADING}`, '#f4f4f5'),
      )
      text(ctx, f.rating, textX, favsY + 56 + lines.length * 14, `600 11px ${MONO}`, colours[1])
    })
  }

  // the months: one stacked bar each, movies at the bottom and seasons above.
  // Months that are not the busiest are dimmed.
  box(ctx, PAD, busyY, inner, busyHeight, CARD, 8)
  text(ctx, 'Busiest month', PAD + 12, busyY + 20, `12px ${BODY}`, MUTED)
  if (s.busiest.length) {
    // the count is movies plus seasons finished, which are not all separate titles
    const label = `${s.busiest.join(', ')} · ${s.busiestCount} finished`
    ctx.font = `600 12px ${HEADING}`
    text(ctx, fit(ctx, label, 190), WIDTH - PAD - 12, busyY + 20, `600 12px ${HEADING}`, '#f4f4f5', 'right')
  }

  const step = (inner - 24) / 12
  const bottom = busyY + 40 + bar // where every bar starts
  const part = (n) => Math.max(2, (n / s.busiestCount) * bar)
  s.months.forEach((month, i) => {
    const x = PAD + 12 + i * step + 2
    const w = step - 4
    const total = month.movies + month.seasons
    ctx.globalAlpha = total === s.busiestCount ? 1 : 0.4
    let top = bottom
    if (total === 0) box(ctx, x, bottom - 3, w, 3, '#3a3a44', 2) // nothing finished: a thin grey line
    if (month.movies > 0) {
      const h = part(month.movies)
      box(ctx, x, top - h, w, h, colours[0], 2)
      top -= h + 1 // 1px gap between the two parts
    }
    if (month.seasons > 0) {
      const h = part(month.seasons)
      box(ctx, x, top - h, w, h, colours[1], 2)
    }
    ctx.globalAlpha = 1
    text(ctx, LETTERS[i], x - 2 + step / 2, bottom + 12, `10px ${MONO}`, total === s.busiestCount ? '#f4f4f5' : MUTED, 'center')
  })

  // "In March: 23 movies · 22 seasons (15 series)", numbers in bar colours
  if (s.busiestSplit) {
    const y = bottom + 36
    const lead = `In ${s.busiest[0]}: `
    text(ctx, lead, PAD + 12, y, `12px ${BODY}`, MUTED)
    ctx.font = `12px ${BODY}`
    let x = PAD + 12 + ctx.measureText(lead).width
    for (const piece of splitPieces(s.busiestSplit)) {
      const colour =
        piece.tone === 'movies' ? colours[0] : piece.tone === 'seasons' ? colours[1] : MUTED
      text(ctx, piece.text, x, y, piece.tone ? `600 12px ${BODY}` : `12px ${BODY}`, colour)
      ctx.font = piece.tone ? `600 12px ${BODY}` : `12px ${BODY}`
      x += ctx.measureText(piece.text).width
    }
  }

  text(ctx, 'cinepipe', PAD, HEIGHT - 18, `11px ${BODY}`, '#71717a')
  if (hasFavs) {
    text(ctx, 'Posters from TMDB', WIDTH - PAD, HEIGHT - 18, `10px ${BODY}`, '#71717a', 'right')
  }
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendPicture(await draw(year, summary, colours), `cinepipe-${year}.png`)
}

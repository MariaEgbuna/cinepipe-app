// Draws a year in review as a tall picture to post: the hours, two tiles,
// rewatches and the average rating, the favorites of the year and the months.
// It is always 360 x 640 (9:16), so at 3x it is 1080 x 1920, the size of a
// story, with everything kept between SAFE_TOP and SAFE_BOTTOM so Instagram's
// own bars do not cover it.

import {
  BODY, HEADING, MONO, SAFE_BOTTOM, SAFE_TOP, WIDTH,
  box, drawLogo, fit, loadFonts, newCanvas, sendPicture, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'

const PAD = 18
const GAP = 8
const FOOT = 20 // room for the footer line under the last card
const CARD = '#18181b'
const MUTED = '#a1a1aa'
const FAVS_HEIGHT = 104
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
export function rewatchText(s) {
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
      .then(() => document.fonts.load(`500 36px ${MONO}`))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas()
  const inner = WIDTH - PAD * 2
  const half = (inner - GAP) / 2
  const hasFavs = s.favourites.length > 0

  // the cards from the top down. With no favorites that card is left out and
  // the months take its room, so the picture is always the same size.
  const hoursY = SAFE_TOP + 40
  const tilesY = hoursY + 60 + GAP
  const pairY = tilesY + 40 + GAP
  const favsY = pairY + 50 + GAP
  const busyY = hasFavs ? favsY + FAVS_HEIGHT + GAP : favsY
  const busyHeight = SAFE_BOTTOM - FOOT - busyY
  const bar = busyHeight - 66 // height of the busiest month's bar

  drawLogo(ctx, PAD, SAFE_TOP, 30)
  text(ctx, `${year} in review`, PAD + 40, SAFE_TOP + 15, `700 16px ${HEADING}`, '#f4f4f5')

  // the hours
  box(ctx, PAD, hoursY, inner, 60, CARD, 8)
  text(ctx, s.hours.toLocaleString('en-GB'), WIDTH / 2, hoursY + 25, `500 32px ${MONO}`, colours[1], 'center')
  text(ctx, 'hours watched', WIDTH / 2, hoursY + 48, `12px ${BODY}`, MUTED, 'center')

  // the two tiles
  ;[
    ['Movies', s.movies],
    ['Series', s.series],
  ].forEach(([label, n], i) => {
    const x = PAD + i * (half + GAP)
    box(ctx, x, tilesY, half, 40, colours[i], 8)
    text(ctx, String(n), x + half / 2, tilesY + 16, `500 20px ${MONO}`, '#111111', 'center')
    text(ctx, label, x + half / 2, tilesY + 32, `600 11px ${HEADING}`, '#111111', 'center')
  })

  // rewatches and the average rating, side by side
  const rewatches = rewatchText(s)
  box(ctx, PAD, pairY, half, 50, CARD, 8)
  text(ctx, 'Rewatches', PAD + 10, pairY + 13, `11px ${BODY}`, MUTED)
  text(ctx, String(rewatches.total), PAD + 10, pairY + 29, `600 15px ${MONO}`, '#f4f4f5')
  text(ctx, rewatches.detail, PAD + 10, pairY + 42, `10px ${BODY}`, MUTED)

  const ratingX = PAD + half + GAP
  box(ctx, ratingX, pairY, half, 50, CARD, 8)
  text(ctx, 'Avg rating', ratingX + 10, pairY + 13, `11px ${BODY}`, MUTED)
  text(ctx, s.average === null ? '-' : s.average.toFixed(1), ratingX + 10, pairY + 29, `600 15px ${MONO}`, '#f4f4f5')
  box(ctx, ratingX + 10, pairY + 39, half - 20, 5, '#303036', 2.5)
  if (s.average !== null) {
    box(ctx, ratingX + 10, pairY + 39, ((half - 20) * s.average) / 10, 5, colours[1], 2.5)
  }

  // the best movie and the best series, each with its poster
  if (hasFavs) {
    const column = (inner - 24) / 2
    box(ctx, PAD, favsY, inner, FAVS_HEIGHT, CARD, 8)
    text(ctx, 'Favorites of the year', PAD + 12, favsY + 14, `11px ${BODY}`, MUTED)
    s.favourites.forEach((f, i) => {
      const x = PAD + 12 + i * column
      const textX = x + 42 + 10
      poster(ctx, posters[i], x, favsY + 30, 42, 63)
      text(ctx, f.type === 'movie' ? 'Movie' : 'Series', textX, favsY + 40, `10px ${BODY}`, f.type === 'movie' ? colours[0] : colours[1])
      ctx.font = `600 11px ${HEADING}`
      const lines = wrap(ctx, f.name, column - 52 - 6, 2)
      lines.forEach((line, n) =>
        text(ctx, line, textX, favsY + 55 + n * 14, `600 11px ${HEADING}`, '#f4f4f5'),
      )
      text(ctx, f.rating, textX, favsY + 59 + lines.length * 14, `600 10px ${MONO}`, colours[1])
    })
  }

  // the months: one stacked bar each, movies at the bottom and seasons above.
  // Months that are not the busiest are dimmed.
  box(ctx, PAD, busyY, inner, busyHeight, CARD, 8)
  text(ctx, 'Busiest month', PAD + 12, busyY + 14, `11px ${BODY}`, MUTED)
  if (s.busiest.length) {
    const label = `${s.busiest.join(', ')} · ${s.busiestCount} ${s.busiestCount === 1 ? 'title' : 'titles'}`
    ctx.font = `600 11px ${HEADING}`
    text(ctx, fit(ctx, label, 190), WIDTH - PAD - 12, busyY + 14, `600 11px ${HEADING}`, '#f4f4f5', 'right')
  }

  const step = (inner - 24) / 12
  const bottom = busyY + 28 + bar // where every bar starts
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
    text(ctx, LETTERS[i], x - 2 + step / 2, bottom + 10, `9px ${MONO}`, total === s.busiestCount ? '#f4f4f5' : MUTED, 'center')
  })

  // "In March: 23 movies · 22 seasons (15 series)", numbers in bar colours
  if (s.busiestSplit) {
    const y = bottom + 27
    const lead = `In ${s.busiest[0]}: `
    text(ctx, lead, PAD + 12, y, `11px ${BODY}`, MUTED)
    ctx.font = `11px ${BODY}`
    let x = PAD + 12 + ctx.measureText(lead).width
    for (const piece of splitPieces(s.busiestSplit)) {
      const colour =
        piece.tone === 'movies' ? colours[0] : piece.tone === 'seasons' ? colours[1] : MUTED
      text(ctx, piece.text, x, y, piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`, colour)
      ctx.font = piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`
      x += ctx.measureText(piece.text).width
    }
  }

  text(ctx, 'cinepipe', PAD, SAFE_BOTTOM - 6, `10px ${BODY}`, '#71717a')
  if (hasFavs) {
    text(ctx, 'Posters from TMDB', WIDTH - PAD, SAFE_BOTTOM - 6, `9px ${BODY}`, '#71717a', 'right')
  }
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendPicture(await draw(year, summary, colours), `cinepipe-${year}.png`)
}
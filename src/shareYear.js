// Draws a year in review as a tall picture to post: the hours, two tiles,
// rewatches and the average rating, the favorites of the year and the months.
// It is always 360 x 640 (9:16), so at 3x it is 1080 x 1920, the size of a
// story.

import {
  BODY, HEADING, HEIGHT, MONO, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, sendPicture, text, wrap, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { ratingColour } from './topRated'

const PAD = 18
const GAP = 9
const TOP = 30
const BOTTOM = HEIGHT - 45 // the last card ends here, above the TMDB line
const FAVS_HEIGHT = 121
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

// s is the summary from YearReview. colours fill the tiles and bars: the movie
// blue, then the series green.
async function draw(year, s, colours) {
  const [posters] = await Promise.all([
    Promise.all(s.favourites.map((f) => loadPoster(f.poster))),
    // the big numbers use a weight that loadAssets does not ask for
    loadAssets()
      .then(() => document.fonts.load(`500 36px ${MONO}`))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas()
  const c = pictureColours()
  const inner = WIDTH - PAD * 2
  const half = (inner - GAP) / 2
  const hasFavs = s.favourites.length > 0

  // the cards from the top down. With no favorites that card is left out and
  // the months take its room, so the picture is always the same size.
  const hoursY = TOP + 56
  const tilesY = hoursY + 68 + GAP
  const pairY = tilesY + 47 + GAP
  const favsY = pairY + 70 + GAP
  const busyY = hasFavs ? favsY + FAVS_HEIGHT + GAP : favsY
  const busyHeight = BOTTOM - busyY
  const bar = busyHeight - 83 // height of the busiest month's bar

  drawLogo(ctx, PAD, TOP, 44)
  text(ctx, `${year} in review`, PAD + 56, TOP + 23, `800 24px ${HEADING}`, c.text)

  // the hours
  box(ctx, PAD, hoursY, inner, 68, c.card, 9)
  text(ctx, s.hours.toLocaleString('en-GB'), WIDTH / 2, hoursY + 28, `500 36px ${MONO}`, c.series, 'center')
  text(ctx, 'hours watched', WIDTH / 2, hoursY + 55, `12px ${BODY}`, c.muted, 'center')

  // the two tiles
  ;[
    ['Movies', s.movies],
    ['Series', s.series],
  ].forEach(([label, n], i) => {
    const x = PAD + i * (half + GAP)
    box(ctx, x, tilesY, half, 47, colours[i], 9)
    text(ctx, String(n), x + half / 2, tilesY + 18, `500 21px ${MONO}`, '#111111', 'center')
    text(ctx, label, x + half / 2, tilesY + 37, `700 11px ${HEADING}`, '#111111', 'center')
  })

  // rewatches and the average rating, side by side
  const rewatches = rewatchText(s)
  box(ctx, PAD, pairY, half, 70, c.card, 9)
  text(ctx, 'Rewatches', PAD + 13, pairY + 17, `11.5px ${BODY}`, c.muted)
  text(ctx, String(rewatches.total), PAD + 13, pairY + 37, `600 17px ${MONO}`, c.text)
  text(ctx, rewatches.detail, PAD + 13, pairY + 56, `10px ${BODY}`, c.muted)

  const ratingX = PAD + half + GAP
  box(ctx, ratingX, pairY, half, 70, c.card, 9)
  text(ctx, 'Avg rating', ratingX + 13, pairY + 17, `11.5px ${BODY}`, c.muted)
  // coloured by the figure as it is written, to one decimal
  const averageColour = s.average === null ? c.text : ratingColour(Number(s.average.toFixed(1)))
  text(ctx, s.average === null ? '-' : s.average.toFixed(1), ratingX + 13, pairY + 37, `600 17px ${MONO}`, averageColour)
  box(ctx, ratingX + 13, pairY + 51, half - 26, 5, c.track, 2.5)
  if (s.average !== null) {
    box(ctx, ratingX + 13, pairY + 51, ((half - 26) * s.average) / 10, 5, averageColour, 2.5)
  }

  // the best movie and the best series, each with its poster
  if (hasFavs) {
    const column = (inner - 26) / 2
    box(ctx, PAD, favsY, inner, FAVS_HEIGHT, c.card, 9)
    text(ctx, 'Favorites of the year', PAD + 13, favsY + 16, `11.5px ${BODY}`, c.muted)
    s.favourites.forEach((f, i) => {
      const x = PAD + 13 + i * column
      const textX = x + 54 + 9
      poster(ctx, posters[i], x, favsY + 31, 54, 81)
      ctx.font = `700 11.5px ${HEADING}`
      const lines = wrap(ctx, f.name, column - 63 - 4, 3)
      // the label, name and rating, centred beside the poster
      let y = favsY + 71.5 - (34 + lines.length * 14) / 2
      text(ctx, f.type === 'movie' ? 'Movie' : 'Series', textX, y + 7, `10px ${BODY}`, f.type === 'movie' ? c.movie : c.series)
      y += 15
      lines.forEach((line) => {
        text(ctx, line, textX, y + 7, `700 11.5px ${HEADING}`, c.text)
        y += 14
      })
      text(ctx, f.rating, textX, y + 11, `600 11px ${MONO}`, ratingColour(f.rating))
    })
  }

  // the months: one stacked bar each, movies at the bottom and seasons above.
  // Months that are not the busiest are dimmed.
  box(ctx, PAD, busyY, inner, busyHeight, c.card, 9)
  text(ctx, 'Busiest month', PAD + 13, busyY + 16, `11.5px ${BODY}`, c.muted)
  if (s.busiest.length) {
    const label = `${s.busiest.join(', ')} · ${s.busiestCount} finished`
    ctx.font = `700 11.5px ${HEADING}`
    text(ctx, fit(ctx, label, 200), WIDTH - PAD - 13, busyY + 16, `700 11.5px ${HEADING}`, c.text, 'right')
  }

  const step = (inner - 24) / 12
  const bottom = busyY + 34 + bar // where every bar starts
  const part = (n) => Math.max(2, (n / s.busiestCount) * bar)
  s.months.forEach((month, i) => {
    const x = PAD + 12 + i * step + 2
    const w = step - 4
    const total = month.movies + month.seasons
    ctx.globalAlpha = total === s.busiestCount ? 1 : c.barFade
    let top = bottom
    if (total === 0) box(ctx, x, bottom - 3, w, 3, c.emptyBar, 2) // nothing finished: a thin grey line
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
    text(ctx, LETTERS[i], x - 2 + step / 2, bottom + 12, `9px ${MONO}`, total === s.busiestCount ? c.text : c.muted, 'center')
  })

  // "In March: 23 movies · 22 seasons (15 series)", numbers in bar colours
  if (s.busiestSplit) {
    const y = bottom + 34
    const lead = `In ${s.busiest[0]}: `
    text(ctx, lead, PAD + 13, y, `11px ${BODY}`, c.muted)
    ctx.font = `11px ${BODY}`
    let x = PAD + 13 + ctx.measureText(lead).width
    for (const piece of splitPieces(s.busiestSplit)) {
      const colour =
        piece.tone === 'movies' ? c.movie : piece.tone === 'seasons' ? c.series : c.muted
      text(ctx, piece.text, x, y, piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`, colour)
      ctx.font = piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`
      x += ctx.measureText(piece.text).width
    }
  }

  drawHandle(ctx, HEIGHT - 31)
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendPicture(await draw(year, summary, colours), `cinepipe-${year}.png`)
}
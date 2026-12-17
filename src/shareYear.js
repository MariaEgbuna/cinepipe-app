// Draws a year in review as a picture to post, in three sizes: the hours and
// the two counts, rewatches and the average rating, the favorites of the year
// and the months.

import {
  BODY, HEADING, MONO, WIDTH,
  box, drawLogo, fit, loadAssets, newCanvas, pictureColours, text, wrap, drawHandle,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { ratingColour } from './topRated'

const PAD = 18
const GAP = 7
// the height of the favorites card in each size
const FAVS_HEIGHT = { post: 100, pin: 118, story: 110 }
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
async function draw(year, s, colours, size) {
  const [posters] = await Promise.all([
    Promise.all(s.favourites.map((f) => loadPoster(f.poster))),
    // the big numbers use a weight that loadAssets does not ask for
    loadAssets()
      .then(() => document.fonts.load(`500 36px ${MONO}`))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas(size.height)
  const { top, bottom: end, handle } = frame(size)
  const c = pictureColours()
  const inner = WIDTH - PAD * 2
  const half = (inner - GAP) / 2
  const hasFavs = s.favourites.length > 0

  // the cards from the top down. With no favorites that card is left out and
  // the months take its room, so the picture is always the same size.
  const favsHeight = FAVS_HEIGHT[size.id]
  const tilesY = top + 52
  const pairY = tilesY + 56 + GAP
  const favsY = pairY + 50 + GAP
  const busyY = hasFavs ? favsY + favsHeight + GAP : favsY
  const busyHeight = end - busyY
  // only the taller sizes have room for the line that splits the busiest month
  const split = size.id === 'post' ? null : s.busiestSplit
  const bar = busyHeight - (split ? 66 : 44) // height of the busiest month's bar

  drawLogo(ctx, PAD, top, 42)
  text(ctx, `${year} in review`, PAD + 54, top + 22, `800 24px ${HEADING}`, c.text)

  // the hours, movies and series in one row
  const third = (inner - GAP * 2) / 3
  ;[
    ['hours watched', s.hours.toLocaleString('en-GB'), c.card, c.series, c.muted],
    ['Movies', String(s.movies), colours[0], '#111111', '#111111'],
    ['Series', String(s.series), colours[1], '#111111', '#111111'],
  ].forEach(([label, n, fill, number, words], i) => {
    const x = PAD + i * (third + GAP)
    box(ctx, x, tilesY, third, 56, fill, 9)
    text(ctx, n, x + third / 2, tilesY + 22, `500 22px ${MONO}`, number, 'center')
    text(ctx, label, x + third / 2, tilesY + 43, `700 11px ${HEADING}`, words, 'center')
  })

  // rewatches and the average rating, side by side
  const rewatches = rewatchText(s)
  box(ctx, PAD, pairY, half, 50, c.card, 9)
  text(ctx, 'Rewatches', PAD + 12, pairY + 15, `11px ${BODY}`, c.muted)
  const total = String(rewatches.total)
  text(ctx, total, PAD + 12, pairY + 35, `600 17px ${MONO}`, c.text)
  ctx.font = `600 17px ${MONO}`
  const detailX = PAD + 12 + ctx.measureText(total).width + 8
  // beside the total, in smaller lettering if the numbers are long
  const detail = rewatches.detail.replace(/[()]/g, '')
  const room = PAD + half - 8 - detailX
  let detailSize = 9.5
  ctx.font = `${detailSize}px ${BODY}`
  while (detailSize > 7 && ctx.measureText(detail).width > room) {
    detailSize -= 0.5
    ctx.font = `${detailSize}px ${BODY}`
  }
  text(ctx, fit(ctx, detail, room), detailX, pairY + 36, `${detailSize}px ${BODY}`, c.muted)

  const ratingX = PAD + half + GAP
  box(ctx, ratingX, pairY, half, 50, c.card, 9)
  text(ctx, 'Avg rating', ratingX + 12, pairY + 15, `11px ${BODY}`, c.muted)
  // coloured by the figure as it is written, to one decimal
  const averageColour = s.average === null ? c.text : ratingColour(Number(s.average.toFixed(1)))
  text(ctx, s.average === null ? '-' : s.average.toFixed(1), ratingX + 12, pairY + 35, `600 17px ${MONO}`, averageColour)
  const trackW = half - 64
  box(ctx, ratingX + 52, pairY + 33, trackW, 5, c.track, 2.5)
  if (s.average !== null) {
    box(ctx, ratingX + 52, pairY + 33, (trackW * s.average) / 10, 5, averageColour, 2.5)
  }

  // the best movie and the best series, each with its poster
  if (hasFavs) {
    const column = (inner - 26) / 2
    const posterH = favsHeight - 34
    const posterW = posterH / 1.5
    box(ctx, PAD, favsY, inner, favsHeight, c.card, 9)
    text(ctx, 'Favorites of the year', PAD + 13, favsY + 14, `11px ${BODY}`, c.muted)
    s.favourites.forEach((f, i) => {
      const x = PAD + 13 + i * column
      const textX = x + posterW + 8
      poster(ctx, posters[i], x, favsY + 26, posterW, posterH)
      ctx.font = `700 11px ${HEADING}`
      // a small poster has room beside it for a shorter name
      const lines = wrap(ctx, f.name, column - posterW - 12, posterH >= 72 ? 3 : 2)
      // the label, name and rating, centred beside the poster
      let y = favsY + 26 + posterH / 2 - (32 + lines.length * 14) / 2
      text(ctx, f.type === 'movie' ? 'Movie' : 'Series', textX, y + 6, `10px ${BODY}`, f.type === 'movie' ? c.movie : c.series)
      y += 18
      lines.forEach((line) => {
        text(ctx, line, textX, y + 2, `700 11px ${HEADING}`, c.text)
        y += 14
      })
      text(ctx, f.rating, textX, y + 6, `600 11px ${MONO}`, ratingColour(f.rating))
    })
  }

  // the months: one stacked bar each, movies at the bottom and seasons above.
  // Months that are not the busiest are dimmed.
  box(ctx, PAD, busyY, inner, busyHeight, c.card, 9)
  text(ctx, 'Busiest month', PAD + 13, busyY + 14, `11.5px ${BODY}`, c.muted)
  if (s.busiest.length) {
    const label = `${s.busiest.join(', ')} · ${s.busiestCount} finished`
    ctx.font = `700 11.5px ${HEADING}`
    text(ctx, fit(ctx, label, 200), WIDTH - PAD - 13, busyY + 14, `700 11.5px ${HEADING}`, c.text, 'right')
  }

  const step = (inner - 24) / 12
  const bottom = busyY + 26 + bar // where every bar starts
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
    text(ctx, LETTERS[i], x - 2 + step / 2, bottom + 9, `9px ${MONO}`, total === s.busiestCount ? c.text : c.muted, 'center')
  })

  // "In March: 23 movies · 22 seasons (15 series)", numbers in bar colours
  if (split) {
    const y = bottom + 27
    const lead = `In ${s.busiest[0]}: `
    text(ctx, lead, PAD + 13, y, `11px ${BODY}`, c.muted)
    ctx.font = `11px ${BODY}`
    let x = PAD + 13 + ctx.measureText(lead).width
    for (const piece of splitPieces(split)) {
      const colour =
        piece.tone === 'movies' ? c.movie : piece.tone === 'seasons' ? c.series : c.muted
      text(ctx, piece.text, x, y, piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`, colour)
      ctx.font = piece.tone ? `600 11px ${BODY}` : `11px ${BODY}`
      x += ctx.measureText(piece.text).width
    }
  }

  drawHandle(ctx, handle)
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary, colours) {
  return sendSized({
    draw: (size) => draw(year, summary, colours, size),
    name: () => `cinepipe-${year}`,
  })
}
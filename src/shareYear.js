// Draws a year in review as a picture to post, in two sizes: the favorites of
// the year as big posters, then the hours and the two counts, and one small line
// for rewatches, the average rating and the busiest month. The month chart stays
// on the Years page.

import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  drawFooter, fit, loadAssets, newCanvas, pictureColours, spacedText, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { ratingColour } from './topRated'

// poster width, the space between the parts, and the writing, in each size
const LOOK = {
  post: { title: 32, titleH: 40, posterW: 144, gap: 14, caption: 74, label: 10, name: 12.5, rating: 15, count: 26, small: 11.5 },
  pin: { title: 42, titleH: 50, posterW: 152, gap: 24, caption: 80, label: 11, name: 14, rating: 17, count: 30, small: 12.5 },
}
const BETWEEN = 14 // between the two posters
const FOOT = 40 // room kept for the signature
const COUNTS_H = 44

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

// A title's name in at most two lines. It gets smaller first, and only a very
// long one ends in "...".
function nameLines(ctx, name, width, largest) {
  for (let size = largest; ; size -= 0.5) {
    ctx.font = `${size}px ${TITLE_SERIF}`
    if (size <= 9 || wrap(ctx, name, width, Infinity).length <= 2) {
      return { size, lines: wrap(ctx, name, width, 2) }
    }
  }
}

// s is the summary from YearReview
async function draw(year, s, size) {
  const [posters] = await Promise.all([
    // drawn large here, so the usual small copy would look soft
    Promise.all(s.favourites.map((f) => loadPoster(f.poster, 'w500'))),
    // the big numbers use a weight that loadAssets does not ask for
    loadAssets()
      .then(() => document.fonts.load(`500 36px ${MONO}`))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas(size.height)
  const c = pictureColours()
  const middle = WIDTH / 2
  const look = LOOK[size.id]
  const { posterW, gap } = look
  const posterH = posterW * 1.5
  // under each poster: its label, the name and the rating
  const captionH = look.caption
  const favsH = s.favourites.length ? posterH + captionH + gap : 0

  // everything sits in the middle of the space above the signature
  const used = look.titleH + gap + favsH + COUNTS_H + gap + 14
  const { top, bottom } = frame(size)
  let y = size.id === 'post'
    ? Math.max(16, (size.height - FOOT - used) / 2)
    : top + Math.max(0, (bottom - top - used) / 2)

  text(ctx, `My ${year}`, middle, y + look.titleH / 2, `${look.title}px ${TITLE_SERIF}`, c.text, 'center')
  y += look.titleH + gap

  if (s.favourites.length) {
    // one favorite alone is centred
    const width = s.favourites.length * (posterW + BETWEEN) - BETWEEN
    s.favourites.forEach((favourite, i) => {
      const x = (WIDTH - width) / 2 + i * (posterW + BETWEEN)
      const centre = x + posterW / 2
      poster(ctx, posters[i], x, y, posterW, posterH, 8)
      if (c.posterEdge) {
        ctx.strokeStyle = c.posterEdge
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(x + 0.5, y + 0.5, posterW - 1, posterH - 1, 8)
        ctx.stroke()
      }
      let line = y + posterH + 14
      spacedText(ctx, `FAVORITE ${favourite.type.toUpperCase()}`, centre, line, `700 ${look.label}px ${HEADING}`, c.best, 1.5)
      const name = nameLines(ctx, favourite.name, posterW + 8, look.name)
      line += 17
      for (const part of name.lines) {
        text(ctx, part, centre, line, `${name.size}px ${TITLE_SERIF}`, c.text, 'center')
        line += look.name + 2
      }
      text(ctx, favourite.rating, centre, line + 4, `600 ${look.rating}px ${MONO}`, ratingColour(Number(favourite.rating)), 'center')
    })
    y += favsH
  }

  // the hours, movies and series in one row
  ;[
    [s.hours.toLocaleString('en-GB'), s.hours === 1 ? 'hour' : 'hours'],
    [String(s.movies), s.movies === 1 ? 'movie' : 'movies'],
    [String(s.series), 'series'],
  ].forEach(([n, label], i) => {
    const x = middle + (i - 1) * 104
    text(ctx, n, x, y + 14, `500 ${look.count}px ${MONO}`, c.text, 'center')
    text(ctx, label, x, y + 36, `600 ${look.small}px ${BODY}`, c.muted, 'center')
  })
  y += COUNTS_H + gap

  // one small line, leaving out whatever there is none of
  const rewatches = rewatchText(s).total
  const line = [
    rewatches > 0 ? `${rewatches} ${rewatches === 1 ? 'rewatch' : 'rewatches'}` : null,
    s.average !== null ? `${s.average.toFixed(1)} average` : null,
    s.busiest.length ? `Busiest: ${s.busiest.join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('  ·  ')
  ctx.font = `${look.small}px ${BODY}`
  text(ctx, fit(ctx, line, WIDTH - 32), middle, y + 7, `${look.small}px ${BODY}`, c.muted, 'center')

  drawFooter(ctx, size.height)
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary) {
  return sendSized({
    draw: (size) => draw(year, summary, size),
    name: () => `cinepipe-${year}`,
  })
}
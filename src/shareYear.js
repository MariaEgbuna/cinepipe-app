// Draws a year in review as a picture to post, in two sizes: the hours at the
// top, then a part for movies and one for series, each with its favorite of the
// year, how many were watched, the average rating and the screens used. The
// month chart stays on the Years page.

import {
  BODY, HEADING, MONO, TITLE_SERIF, WIDTH,
  box, drawFooter, fit, loadAssets, newCanvas, pictureColours, spacedText, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { ratingColour } from './topRated'
import { formatNumber } from './format'

// sizes in each shape. rule is the space above and below the line that starts a
// part, and head the room its "MOVIES" or "SERIES" takes.
const LOOK = {
  post: {
    title: 32, titleH: 36, hours: 32, hoursH: 40, sub: 11, subH: 18,
    ruleTop: 7, ruleGap: 6, head: 16, posterW: 84,
    fav: 8.5, name: 16, rating: 13, fact: 11, factStep: 16, screen: 10.5,
  },
  pin: {
    title: 40, titleH: 50, hours: 40, hoursH: 52, sub: 12, subH: 24,
    ruleTop: 13, ruleGap: 11, head: 20, posterW: 100,
    fav: 8.5, name: 18, rating: 15, fact: 12, factStep: 19, screen: 11.5,
  },
}
const SIDE = 32 // the margin at each side
const BETWEEN = 16 // between a poster and the writing beside it

// The rewatch line on the page, in parts, leaving out a part that is 0.
// Movie rewatches count watches and series count shows, like the tiles.
export function rewatchParts(s) {
  return [
    { n: s.movieRewatches, words: s.movieRewatches === 1 ? 'movie rewatch' : 'movie rewatches' },
    { n: s.seriesRewatched, words: 'series rewatched' },
  ].filter((part) => part.n > 0)
}

// The rewatch box on phones: the total, then what it is made of, e.g.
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

// A line that gets smaller until it fits the width, then is cut short
function oneLine(ctx, string, x, y, width, size, font, colour, align = 'left') {
  let at = size
  ctx.font = font(at)
  while (at > 8 && ctx.measureText(string).width > width) {
    at -= 0.5
    ctx.font = font(at)
  }
  text(ctx, fit(ctx, string, width), x, y, font(at), colour, align)
}

const body = (size) => `${size}px ${BODY}`

// The movies part or the series part, from what the summary says about each.
// One with nothing finished and no favorite is left out.
function partsOf(s) {
  return [
    {
      type: 'movie', heading: 'MOVIES', kind: s.movie,
      watched: s.movies, rewatches: s.movieRewatches, by: 'Movies by screen',
    },
    {
      type: 'series', heading: 'SERIES', kind: s.show,
      watched: s.series, rewatches: s.seriesRewatched, by: 'Seasons by screen',
    },
  ]
    .map((part) => ({ ...part, favourite: s.favourites.find((f) => f.type === part.type) }))
    .filter((part) => part.watched > 0 || part.favourite)
}

// What is written beside a part's poster, line by line, and how tall it is
function column(ctx, part, width, look) {
  const c = pictureColours()
  const lines = [] // each is its height and how to draw it
  const add = (height, draw) => lines.push({ height, draw })
  const { favourite, kind, watched, rewatches } = part

  if (favourite) {
    add(12, (x, y) =>
      spacedText(ctx, `FAVORITE ${favourite.type.toUpperCase()}`, x, y + 5, `700 ${look.fav}px ${HEADING}`, c.faint, 1.5, 'left'))
    const name = nameLines(ctx, favourite.name, width, look.name)
    for (const line of name.lines) {
      add(look.name + 3, (x, y) => text(ctx, line, x, y + (look.name + 3) / 2, `${name.size}px ${TITLE_SERIF}`, c.text))
    }
    add(look.rating + 4, (x, y) =>
      text(ctx, favourite.rating, x, y + (look.rating + 4) / 2 + 1, `600 ${look.rating}px ${MONO}`, ratingColour(Number(favourite.rating))))
    add(4, () => {})
  }

  const counts = [
    `${formatNumber(watched)} watched`,
    rewatches > 0 ? `${formatNumber(rewatches)} ${rewatches === 1 ? 'rewatch' : 'rewatches'}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const facts = [counts, kind.average === null ? null : `${kind.average.toFixed(1)} avg rating`]
  for (const fact of facts.filter(Boolean)) {
    add(look.factStep, (x, y) => oneLine(ctx, fact, x, y + look.factStep / 2, width, look.fact, body, c.text))
  }

  if (kind.screens.length) {
    const screens = kind.screens.map(({ device, n }) => `${device} ${formatNumber(n)}`).join(' · ')
    const step = look.screen + 3.5
    add(4, () => {})
    add(step, (x, y) => text(ctx, part.by, x, y + step / 2, body(look.screen), c.faint))
    add(step, (x, y) => oneLine(ctx, screens, x, y + step / 2, width, look.screen, body, c.muted))
  }

  return { lines, height: lines.reduce((sum, line) => sum + line.height, 0) }
}

// s is the summary from YearReview
async function draw(year, s, size) {
  const parts = partsOf(s)
  const [posters] = await Promise.all([
    // drawn large here, so the usual small copy would look soft
    Promise.all(parts.map((part) => loadPoster(part.favourite?.poster, 'w500'))),
    // the big numbers use a weight that loadAssets does not ask for
    loadAssets()
      .then(() => Promise.all([`700 32px ${MONO}`, `700 11px ${HEADING}`].map((f) => document.fonts.load(f))))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas(size.height)
  const c = pictureColours()
  const middle = WIDTH / 2
  const look = LOOK[size.id]
  const posterH = look.posterW * 1.5

  // a part with a favorite has its writing beside the poster
  const textX = (part) => (part.favourite ? SIDE + look.posterW + BETWEEN : SIDE)
  const columns = parts.map((part) => column(ctx, part, WIDTH - SIDE - textX(part), look))
  const rowH = columns.map((col, i) => Math.max(col.height, parts[i].favourite ? posterH : 0))

  const top = look.titleH + look.hoursH + look.subH
  const used = top + rowH.reduce((sum, h) => sum + look.ruleTop + look.ruleGap + look.head + h, 0)
  // everything sits in the middle of the space above the signature
  const space = size.id === 'post' ? { top: 14, bottom: size.height - 38 } : frame(size)
  let y = space.top + Math.max(0, (space.bottom - space.top - used) / 2)

  text(ctx, `My ${year}`, middle, y + look.titleH / 2, `${look.title}px ${TITLE_SERIF}`, c.text, 'center')
  y += look.titleH

  // the hours large, with two small words beside them
  const hours = formatNumber(s.hours)
  const hoursFont = `700 ${look.hours}px ${MONO}`
  const wordFont = `600 13px ${BODY}`
  ctx.font = hoursFont
  const numberW = ctx.measureText(hours).width
  ctx.font = wordFont
  const wordsW = ctx.measureText('watched').width
  const left = middle - (numberW + 8 + wordsW) / 2
  text(ctx, hours, left, y + look.hoursH / 2, hoursFont, c.best)
  text(ctx, s.hours === 1 ? 'hour' : 'hours', left + numberW + 8, y + look.hoursH / 2 - 8, wordFont, c.text)
  text(ctx, 'watched', left + numberW + 8, y + look.hoursH / 2 + 8, wordFont, c.text)
  y += look.hoursH

  const summary = [
    s.busiest.length ? `Busiest: ${s.busiest.join(', ')}` : null,
    s.average !== null ? `${s.average.toFixed(1)} overall avg` : null,
  ]
    .filter(Boolean)
    .join('  ·  ')
  oneLine(ctx, summary, middle, y + look.subH / 2, WIDTH - SIDE * 2, look.sub, body, c.muted, 'center')
  y += look.subH

  parts.forEach((part, i) => {
    y += look.ruleTop
    box(ctx, SIDE, y, WIDTH - SIDE * 2, 1, c.rule, 0)
    y += look.ruleGap
    spacedText(ctx, part.heading, SIDE, y + look.head / 2 - 1, `700 11px ${HEADING}`, c.best, 2, 'left')
    y += look.head

    if (part.favourite) {
      const posterY = y + (rowH[i] - posterH) / 2
      poster(ctx, posters[i], SIDE, posterY, look.posterW, posterH, 6)
      if (c.posterEdge) {
        ctx.strokeStyle = c.posterEdge
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(SIDE + 0.5, posterY + 0.5, look.posterW - 1, posterH - 1, 6)
        ctx.stroke()
      }
    }
    let line = y + (rowH[i] - columns[i].height) / 2
    for (const one of columns[i].lines) {
      one.draw(textX(part), line)
      line += one.height
    }
    y += rowH[i]
  })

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
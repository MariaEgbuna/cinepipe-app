// Draws a year, or all time, as a picture to post, in two sizes: the hours
// large at the top, the favorite movie and series as two big posters with a
// glow from their colours, the numbers for each under its poster, and a bar
// showing how the hours split. The month chart stays on the Stats page.

import {
  BODY, HEADING, TITLE_SERIF, WIDTH,
  box, drawFooter, fit, loadAssets, newCanvas, pictureColours, signatureY, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { sendSized } from './shareSizes'
import { ratingColour } from './topRated'
import { formatNumber } from './format'
import { currentTheme } from './theme'

// sizes and heights in each shape
const LOOK = {
  post: {
    top: 13, title: 23, titleH: 28, hours: 46, hoursH: 54, days: 17, daysH: 24,
    sub: 11.5, subH: 18, gap: 8, posterH: 216, name: 15, rating: 12.5,
    hoursEach: 17, count: 12.5, small: 10,
  },
  pin: {
    top: 50, title: 28, titleH: 36, hours: 52, hoursH: 66, days: 20, daysH: 30,
    sub: 13, subH: 24, gap: 14, posterH: 225, name: 17, rating: 14,
    hoursEach: 21, count: 14, small: 11,
  },
}
const SIDE = 20 // the margin at each side
const BETWEEN = 20 // between the two columns
const COLUMN = (WIDTH - SIDE * 2 - BETWEEN) / 2
// how strong the glow behind a poster is
const GLOW = { dark: 0.6, light: 0.45 }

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
    const all = wrap(ctx, name, width, Infinity)
    const fits = all.length <= 2 && all.every((line) => ctx.measureText(line).width <= width)
    if (size <= 10 || fits) return { size, lines: wrap(ctx, name, width, 2) }
  }
}

// A centred line that gets smaller until it fits, then is cut short
function oneLine(ctx, string, x, y, width, size, font, colour) {
  let at = size
  ctx.font = font(at)
  while (at > 8 && ctx.measureText(string).width > width) {
    at -= 0.5
    ctx.font = font(at)
  }
  text(ctx, fit(ctx, string, width), x, y, font(at), colour, 'center')
}

const body = (size) => `${size}px ${BODY}`
const strong = (size) => `600 ${size}px ${BODY}`
const big = (size) => `800 ${size}px ${HEADING}`

// The movies part or the series part. One with nothing finished and no
// favorite is left out.
function partsOf(s) {
  // rounded so the two always add up to the total
  const movieHours = Math.round(s.movieHours)
  return [
    {
      type: 'movie', hours: movieHours, watched: s.movies, one: 'movie', many: 'movies',
      rewatches: s.movieRewatches, average: s.movie.average,
    },
    {
      type: 'series', hours: s.hours - movieHours, watched: s.series, one: 'series', many: 'series',
      rewatches: s.seriesRewatched, average: s.show.average,
    },
  ]
    .map((part) => ({ ...part, favourite: s.favourites.find((f) => f.type === part.type) }))
    .filter((part) => part.watched > 0 || part.favourite)
}

// The colour of a poster, made a little richer. Pixels with more colour count
// for more, so a mostly black or grey poster still gives its own tint.
function glowColour(img) {
  const small = document.createElement('canvas')
  small.width = small.height = 16
  const sctx = small.getContext('2d')
  sctx.drawImage(img, 0, 0, 16, 16)
  const { data } = sctx.getImageData(0, 0, 16, 16)
  const sum = [0, 0, 0]
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [data[i], data[i + 1], data[i + 2]]
    const weight = Math.max(...rgb) - Math.min(...rgb) + 8
    rgb.forEach((v, k) => (sum[k] += v * weight))
    total += weight
  }
  const [r, g, b] = sum.map((v) => v / total / 255)
  const max = Math.max(r, g, b)
  const spread = max - Math.min(r, g, b)
  let hue = 0
  if (spread) {
    if (max === r) hue = ((g - b) / spread + 6) % 6
    else if (max === g) hue = (b - r) / spread + 2
    else hue = (r - g) / spread + 4
  }
  const light = (max * 2 - spread) / 2
  const saturation = spread ? spread / (1 - Math.abs(2 * light - 1)) : 0
  return { hue: Math.round(hue * 60), saturation: Math.round(Math.min(1, saturation * 2.2) * 100) }
}

// A soft oval of the poster's colour that fades out. It is a gradient, not a
// blur, because Safari on iPhone does not blur on a canvas.
function glow(ctx, img, x, y, w, h) {
  if (!img) return
  const { hue, saturation } = glowColour(img)
  const theme = currentTheme()
  const colour = (alpha) => `hsla(${hue}, ${saturation}%, ${theme === 'dark' ? 48 : 55}%, ${alpha})`
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0, colour(GLOW[theme]))
  fade.addColorStop(0.55, colour(GLOW[theme] * 0.75))
  fade.addColorStop(1, colour(0))
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.scale(w * 0.95, h * 0.72)
  ctx.fillStyle = fade
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

// s is from statsSummary. year is '' for all time.
async function draw(year, s, size) {
  const parts = partsOf(s)
  const [posters] = await Promise.all([
    // drawn large here, so the usual small copy would look soft
    Promise.all(parts.map((part) => loadPoster(part.favourite?.poster, 'w500'))),
    // these weights are not all asked for by loadAssets
    loadAssets()
      .then(() => Promise.all([big(46), strong(12)].map((f) => document.fonts.load(f))))
      .catch(() => {}),
  ])

  const { canvas, ctx } = newCanvas(size.height)
  const c = pictureColours()
  const middle = WIDTH / 2
  const look = LOOK[size.id]
  const full = WIDTH - SIDE * 2
  // one part on its own sits in the middle
  const centres = parts.length === 1
    ? [middle]
    : [SIDE + COLUMN / 2, WIDTH - SIDE - COLUMN / 2]

  // the space for names is the same on both sides, so the ratings stay level
  const names = parts.map((part) =>
    part.favourite ? nameLines(ctx, part.favourite.name, COLUMN, look.name) : null)
  const nameRows = Math.max(1, ...names.map((name) => name?.lines.length ?? 0))
  const nameStep = look.name + 2
  const textH = nameRows * nameStep + look.rating + 5 + look.gap / 2
    + look.hoursEach + 7 + look.count + 5 + look.small + 4

  const showDays = s.hours >= 48
  const head = look.titleH + look.hoursH + (showDays ? look.daysH : 0) + look.subH
  const barY = signatureY(size.height) - 24
  // posters keep their shape, and only shrink when long names need the room
  const posterH = Math.min(look.posterH, barY - look.top - head - textH - look.gap * 2 - 8)
  const posterW = posterH / 1.5
  // any space left over is shared above and below
  const spare = Math.max(0, barY - 8 - look.top - head - look.gap - posterH - 7 - textH)
  let y = look.top + spare / 2
  const posterY = y + head + look.gap

  // glows go first, so nothing is painted over
  parts.forEach((_, i) => glow(ctx, posters[i], centres[i] - posterW / 2, posterY, posterW, posterH))

  const line = (string, height, size, font, colour) => {
    oneLine(ctx, string, middle, y + height / 2, full, size, font, colour)
    y += height
  }
  const title = year ? `My ${year}` : s.since ? `Since ${s.since}` : 'My watch diary'
  line(title, look.titleH, look.title, (n) => `${n}px ${TITLE_SERIF}`, c.text)
  line(`${formatNumber(s.hours)} ${s.hours === 1 ? 'hour' : 'hours'}`, look.hoursH, look.hours, big, c.best)
  // only full days, and none under two days
  if (showDays) {
    line(`That\u2019s ${formatNumber(Math.floor(s.hours / 24))} days.`, look.daysH, look.days, big, c.text)
  }
  const busiest = s.busiest.length > 1 ? 'Busiest' : 'Busiest month'
  const summary = [
    year ? s.busiest.length && `${busiest}: ${s.busiest.join(', ')}` : s.since && 'My watch diary',
    s.average !== null && `${s.average.toFixed(1)} average`,
  ]
    .filter(Boolean)
    .join('  \u00b7  ')
  line(summary, look.subH, look.sub, body, c.muted)

  parts.forEach((part, i) => {
    const x = centres[i]
    poster(ctx, posters[i], x - posterW / 2, posterY, posterW, posterH, 8)
    let at = posterY + posterH + 7
    const row = (string, height, size, font, colour) => {
      oneLine(ctx, string, x, at + height / 2, COLUMN, size, font, colour)
      at += height
    }

    const name = names[i]
    name?.lines.forEach((words, n) =>
      text(ctx, words, x, at + n * nameStep + nameStep / 2, `${name.size}px ${TITLE_SERIF}`, c.text, 'center'))
    at += nameRows * nameStep
    if (part.favourite) {
      const { rating } = part.favourite
      row(`${rating} / 10`, look.rating + 5, look.rating, strong, ratingColour(Number(rating)))
    } else {
      at += look.rating + 5
    }
    at += look.gap / 2

    const tone = part.type === 'movie' ? c.movie : c.best
    row(`${formatNumber(part.hours)} ${part.hours === 1 ? 'hour' : 'hours'}`, look.hoursEach + 7, look.hoursEach, big, tone)
    row(`${formatNumber(part.watched)} ${part.watched === 1 ? part.one : part.many}`, look.count + 5, look.count, strong, c.text)
    const small = [
      part.rewatches > 0 && `${formatNumber(part.rewatches)} ${part.rewatches === 1 ? 'rewatch' : 'rewatches'}`,
      part.average !== null && `${part.average.toFixed(1)} avg`,
    ]
      .filter(Boolean)
      .join(' \u00b7 ')
    row(small, look.small + 4, look.small, body, c.muted)
  })

  // the split of the hours: movies, then series
  const total = parts.reduce((sum, part) => sum + part.hours, 0)
  const shown = parts.filter((part) => part.hours > 0)
  let left = SIDE
  shown.forEach((part) => {
    const width = ((full - (shown.length - 1) * 3) * part.hours) / total
    box(ctx, left, barY, width, 5, part.type === 'movie' ? c.movie : c.best, 2.5)
    left += width + 3
  })

  drawFooter(ctx, size.height)
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareYear(year, summary) {
  return sendSized({
    draw: (size) => draw(year, summary, size),
    name: () => `cinepipe-${year || 'all-time'}`,
  })
}
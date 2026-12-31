// A list as pictures to share: its posters in the order given. Every picture has the
// list's name and how much of it is watched, except Favorites. A long
// list goes across several pictures, as evenly as it can. Nothing here runs
// until the share button is tapped.
import {
  BODY,
  TITLE_SERIF,
  WIDTH,
  drawFooter,
  fit,
  loadAssets,
  newCanvas,
  pictureColours,
  signatureY,
  text,
  wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { HEADS, frame, sendSized } from './shareSizes'
import { isWatched, progressOf, progressText } from './listsData'
import { slug } from './format'
import { fetchAll } from './fetchAll'
import { drawReviews, scoreOf } from './shareReviews'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 6
const MAX_PICTURES = 20 // what one Instagram post can hold

// Posters across a picture, in both sizes
const ACROSS = 4
const PIN_ROWS = 4 // a Pin holds this many rows, with posters as big as that allows

// How far the heading reaches below the top, with and without "9 of 20 watched".
// Every picture has the same heading, so every picture holds the same number.
// A Post's numbers; a Pin's heading is bigger (see HEADS)
const HEAD_PROGRESS = 60
const HEAD_PLAIN = 44

// The two looks. Watched titles are in colour either way.
const LOOKS = [
  { id: 'watched', label: "Progress" },
  { id: 'colour', label: 'Colour' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'top', label: 'Top Rated' },
]
const DIM = 0.35

export class TooLongError extends Error {}

// How many rows of this poster height fit in the space
const rowsFit = (space, height) => Math.max(1, Math.floor((space + GAP) / (height + GAP)))

// How many titles go on each picture: every picture is filled, and the last
// one has what is left
function splitCounts(total, each) {
  const counts = []
  for (let left = total; left > 0; left -= each) counts.push(Math.min(each, left))
  return counts
}

// A title with no poster gets its name on the plain card
function nameCard(ctx, title, x, y, w, h, colour) {
  ctx.font = `600 10px ${BODY}`
  const lines = wrap(ctx, title, w - 10, 5)
  const step = 12
  let line = y + h / 2 - ((lines.length - 1) * step) / 2
  for (const words of lines) {
    text(ctx, words, x + w / 2, line, `600 10px ${BODY}`, colour, 'center')
    line += step
  }
}

// The list name, centred, in the largest serif size that fits one line
function drawName(ctx, name, y, largest) {
  const c = pictureColours()
  let size = largest
  ctx.font = `${size}px ${TITLE_SERIF}`
  while (size > 16 && ctx.measureText(name).width > INNER) {
    size -= 2
    ctx.font = `${size}px ${TITLE_SERIF}`
  }
  text(ctx, fit(ctx, name, INNER), WIDTH / 2, y, `${size}px ${TITLE_SERIF}`, c.text, 'center')
}

function drawHeading(ctx, { name, progress, showProgress }, top, size) {
  const c = pictureColours()
  const post = size.id === 'post'
  const head = HEADS[size.id]
  drawName(ctx, name, top + (post ? 15 : head.titleY), head.title)
  if (showProgress) {
    text(ctx, progressText(progress), WIDTH / 2, top + (post ? 41 : head.subY), `600 ${post ? 12 : head.sub}px ${BODY}`, c.best, 'center')
  }
}

async function draw({ name, titles }, size, look) {
  const progress = progressOf(titles)
  const showProgress = look === 'watched'
  const { top, bottom } = frame(size)
  const post = size.id === 'post'
  const full = post ? HEAD_PROGRESS : HEADS.pin.height
  const listTop = top + (showProgress ? full : full - (HEAD_PROGRESS - HEAD_PLAIN))

  let width = (INNER - GAP * (ACROSS - 1)) / ACROSS
  // sized with the taller heading, so both looks put the same number on each
  if (!post) width = Math.min(width, ((bottom - top - full - GAP * (PIN_ROWS - 1)) / PIN_ROWS) / 1.5)
  const height = width * 1.5
  const left = (WIDTH - ACROSS * width - GAP * (ACROSS - 1)) / 2
  const rows = post ? rowsFit(bottom - listTop, height) : PIN_ROWS
  const counts = splitCounts(titles.length, rows * ACROSS)
  if (counts.length > MAX_PICTURES) throw new TooLongError()

  await loadAssets().catch(() => {})
  const c = pictureColours()

  const canvases = []
  let start = 0
  for (const [index, count] of counts.entries()) {
    const slice = titles.slice(start, start + count)
    const posters = await Promise.all(slice.map((t) => loadPoster(t.poster_path)))
    const { canvas, ctx } = newCanvas(size.height)

    drawHeading(ctx, { name, progress, showProgress }, top, size)

    slice.forEach((title, i) => {
      const x = left + (i % ACROSS) * (width + GAP)
      const y = listTop + Math.floor(i / ACROSS) * (height + GAP)
      const dim = look === 'watched' && !isWatched(title)
      ctx.globalAlpha = dim ? DIM : 1
      poster(ctx, posters[i], x, y, width, height)
      if (!posters[i]) nameCard(ctx, title.title ?? '', x, y, width, height, c.muted)
      ctx.globalAlpha = 1
      // a thin edge in the light look, so a pale poster keeps its shape. It is
      // drawn at full strength, on dimmed posters too.
      if (c.posterEdge) {
        ctx.strokeStyle = c.posterEdge
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(x + 0.5, y + 0.5, width - 1, height - 1, 4)
        ctx.stroke()
      }
    })

    // which picture of the set this is, level with the signature
    if (counts.length > 1) {
      text(ctx, `${index + 1} / ${counts.length}`, PAD, signatureY(size.height), `500 10px ${BODY}`, c.faint)
    }
    drawFooter(ctx, size.height)
    canvases.push(canvas)
    start += count
  }
  return canvases
}

// titles are the titles to draw, in the order to draw them, each with title, type, watch_status and
// poster_path. Returns 'shared', 'cancelled' or 'saved'. Throws TooLongError when
// the list would need more pictures than one post can hold. favorites leaves out
// the watched count and the choice of look: every poster is in colour.
export function shareList({ name, titles, favorites }) {
  let watches // read once, and only if a review picture is asked for
  async function reviews(size, topOnly) {
    if (!watches) {
      const result = await fetchAll('watch_history')
      if (result.error) throw new Error(result.error.message)
      watches = result.data
    }
    const scored = titles.map((t) => ({
      ...t,
      ...scoreOf(watches, t),
      watched: favorites || isWatched(t),
    }))
    const pages = await drawReviews({ name, titles: scored }, size, topOnly)
    if (pages.length > MAX_PICTURES) throw new TooLongError()
    if (!pages.length) throw new Error('Nothing rated to show yet.')
    return pages
  }
  // every favorite is watched, so there is no watched marking to offer
  const looks = favorites ? LOOKS.filter((l) => l.id !== 'watched') : LOOKS
  return sendSized({
    rows: [{ options: looks, value: looks[0].id }],
    draw: (size, look) =>
      look === 'reviews' || look === 'top'
        ? reviews(size, look === 'top')
        : draw({ name, titles }, size, favorites ? 'colour' : look),
    name: () => `cinepipe-list-${slug(name) || 'list'}`,
  })
}

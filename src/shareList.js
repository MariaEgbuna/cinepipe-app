// A list as pictures to share: its posters in list order, each with its number.
// The first picture has the list's name and how much of it is watched. A long
// list goes across several pictures, as evenly as it can. Nothing here runs
// until the share button is tapped.
import {
  BODY,
  HEADING,
  MONO,
  WIDTH,
  box,
  drawHandle,
  drawLogo,
  fit,
  loadAssets,
  newCanvas,
  pictureColours,
  text,
  wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { frame, sendSized } from './shareSizes'
import { isWatched, progressOf, progressText } from './listsData'

const PAD = 20
const INNER = WIDTH - PAD * 2
const GAP = 6
const MAX_PICTURES = 20 // what one Instagram post can hold

// Posters across a picture. A story is narrower to look at, so it has fewer
// and bigger posters.
const ACROSS = { post: 5, pin: 5, story: 4 }

// How far the heading reaches below the top, with and without the progress.
// Every picture has the same heading, so every picture holds the same number.
const HEAD_PROGRESS = 84
const HEAD_PLAIN = 56

// The two looks. Watched titles are in colour either way.
const LOOKS = [
  { id: 'watched', label: "Show what I've watched" },
  { id: 'colour', label: 'All in colour' },
]
const DIM = 0.35

export class TooLongError extends Error {}

// How many rows of this poster height fit in the space
const rowsFit = (space, height) => Math.max(1, Math.floor((space + GAP) / (height + GAP)))

// How many titles go on each picture: every picture is filled, and the last
// one has what is left
export function splitCounts(total, each) {
  const counts = []
  for (let left = total; left > 0; left -= each) counts.push(Math.min(each, left))
  return counts
}

// the place in the list, on the poster's top corner. Long lists need a wider one.
function badge(ctx, number, x, y) {
  const label = String(number)
  const width = label.length > 2 ? 7 + label.length * 5.5 : 16
  box(ctx, x + 3, y + 3, width, 16, 'rgba(0,0,0,0.78)', 8)
  text(ctx, label, x + 3 + width / 2, y + 11.5, `700 9px ${MONO}`, '#ffffff', 'center')
}

// A title with no poster gets its name on the plain card
function nameCard(ctx, title, x, y, w, h, colour) {
  ctx.font = `600 8px ${BODY}`
  const lines = wrap(ctx, title, w - 10, 6)
  const step = 10
  let line = y + h / 2 - ((lines.length - 1) * step) / 2
  for (const words of lines) {
    text(ctx, words, x + w / 2, line, `600 8px ${BODY}`, colour, 'center')
    line += step
  }
}

// The name in the largest size that fits one line
function drawName(ctx, name, x, y, width) {
  const c = pictureColours()
  let size = 26
  ctx.font = `800 ${size}px ${HEADING}`
  while (size > 16 && ctx.measureText(name).width > width) {
    size -= 2
    ctx.font = `800 ${size}px ${HEADING}`
  }
  text(ctx, fit(ctx, name, width), x, y, `800 ${size}px ${HEADING}`, c.text)
}

function drawHeading(ctx, { name, progress, showProgress, number, count }, top) {
  const c = pictureColours()
  drawLogo(ctx, PAD, top, 44)
  const headX = PAD + 56
  const kicker = 'CINEPIPE'.split('').join('\u200a')
  text(ctx, kicker, headX, top + 8, `600 10px ${MONO}`, c.best)
  if (count > 1)
    text(ctx, `${number} / ${count}`, WIDTH - PAD, top + 8, `10px ${MONO}`, c.faint, 'right')
  drawName(ctx, name, headX, top + 30, WIDTH - PAD - headX)

  if (!showProgress) return
  const share = progress.total === 0 ? 0 : progress.done / progress.total
  text(ctx, progressText(progress), PAD, top + 57, `600 12px ${BODY}`, c.muted)
  text(
    ctx,
    `${Math.round(share * 100)}%`,
    WIDTH - PAD,
    top + 57,
    `600 12px ${MONO}`,
    c.best,
    'right',
  )
  box(ctx, PAD, top + 68, INNER, 6, c.track, 3)
  if (share > 0) box(ctx, PAD, top + 68, Math.max(6, INNER * share), 6, c.best, 3)
}

async function draw({ name, titles }, size, look) {
  const progress = progressOf(titles)
  const showProgress = look === 'watched'
  const across = ACROSS[size.id]
  const width = (INNER - GAP * (across - 1)) / across
  const height = width * 1.5
  const { top, bottom, handle } = frame(size)

  const listTop = top + (showProgress ? HEAD_PROGRESS : HEAD_PLAIN)
  const counts = splitCounts(titles.length, rowsFit(bottom - listTop, height) * across)
  if (counts.length > MAX_PICTURES) throw new TooLongError()

  await loadAssets()
    // the heading uses a weight that loadAssets does not ask for
    .then(() => document.fonts.load(`800 26px ${HEADING}`))
    .catch(() => {})
  const c = pictureColours()

  const canvases = []
  let start = 0
  for (const [index, count] of counts.entries()) {
    const slice = titles.slice(start, start + count)
    const posters = await Promise.all(slice.map((t) => loadPoster(t.poster_path)))
    const { canvas, ctx } = newCanvas(size.height)

    drawHeading(ctx, { name, progress, showProgress, number: index + 1, count: counts.length }, top)

    slice.forEach((title, i) => {
      const x = PAD + (i % across) * (width + GAP)
      const y = listTop + Math.floor(i / across) * (height + GAP)
      const dim = look === 'watched' && !isWatched(title)
      ctx.globalAlpha = dim ? DIM : 1
      poster(ctx, posters[i], x, y, width, height)
      if (!posters[i]) nameCard(ctx, title.title ?? '', x, y, width, height, c.muted)
      ctx.globalAlpha = 1
      badge(ctx, start + i + 1, x, y)
    })

    drawHandle(ctx, handle)
    canvases.push(canvas)
    start += count
  }
  return canvases
}

const slug = (string) =>
  string
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// titles are the list's titles in order, each with title, type, watch_status and
// poster_path. Returns 'shared', 'cancelled' or 'saved'. Throws TooLongError when
// the list would need more pictures than one post can hold.
export function shareList({ name, titles }) {
  return sendSized({
    rows: [{ options: LOOKS, value: 'watched' }],
    draw: (size, look) => draw({ name, titles }, size, look),
    name: () => `cinepipe-list-${slug(name) || 'list'}`,
  })
}

// The yearly goal as a picture: a card for movies and one for seasons, in two
// sizes. The title and colours follow how far the year has got.
import {
  BODY, HEADING, TITLE_SERIF, WIDTH,
  box, drawFooter, loadAssets, newCanvas, pictureColours, spacedText, text,
} from './shareImage'
import { frame, sendSized } from './shareSizes'
import { currentTheme } from './theme'

const PAD = 36
const INNER = WIDTH - PAD * 2
const CARD_GAP = 12

const GOLD = { dark: '#e8c46a', light: '#8a6400' }
// the progress picture is headed by the year's goal, like "Couch Goals '27"
const TITLES = { kickoff: 'Press Play', wrap: 'That\u2019s a Wrap' }

// The small line over the title
function kickerFor(stage, { year, month, both }) {
  if (stage === 'kickoff') return `Couch Goals '${String(year).slice(2)}`
  if (stage === 'progress') return `Still on the couch \u00b7 ${month}`
  return both ? 'Certified couch potato' : 'Life got in the way'
}

// the same drawings as the icons on the goal cards, on a 24 by 24 grid
const ICONS = {
  movies: 'M5 4h14v16H5zM8.5 4v16M15.5 4v16M5 9h3.5M5 15h3.5M15.5 9H19M15.5 15H19M8.5 12h7',
  seasons: 'M4 8h16v12H4zM8 3.5 12 8l4-4.5',
}

// A faint strip of film curving through a corner
function filmStrip(ctx, [x1, y1, cx1, cy1, cx2, cy2, x2, y2]) {
  const { bg, text: ink } = pictureColours()
  const line = (width, colour, alpha, dash = []) => {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.setLineDash(dash)
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2)
    ctx.stroke()
  }
  ctx.save()
  line(29, ink, 0.07)
  line(15, bg, 1)
  line(23, ink, 0.1, [5, 6])
  line(17, bg, 1, [5, 6])
  ctx.restore()
}

// a four-pointed star
function sparkle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
}

// The card's background: a soft glow round it, and its colour fading in from a corner
function glowCard(ctx, y, height, colour, edge) {
  const { card } = pictureColours()
  ctx.save()
  ctx.shadowColor = `${edge}44`
  ctx.shadowBlur = 60 // in the canvas's own dots, not the picture's units
  box(ctx, PAD, y, INNER, height, card, 12)
  ctx.restore()
  const fade = ctx.createLinearGradient(PAD, y, PAD + INNER * 0.6, y + height)
  fade.addColorStop(0, `${colour}1f`)
  fade.addColorStop(1, `${colour}00`)
  box(ctx, PAD, y, INNER, height, fade, 12)
  ctx.strokeStyle = `${edge}77`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(PAD + 0.5, y + 0.5, INNER - 1, height - 1, 12)
  ctx.stroke()
}

function icon(ctx, path, x, y, colour) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(0.75, 0.75)
  ctx.strokeStyle = colour
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(path))
  ctx.restore()
}

// the line at the bottom of a card
function note(stage, part) {
  if (stage === 'kickoff') {
    const monthly = Math.round(part.total / 12)
    return `${part.total % 12 ? 'about ' : ''}${monthly} a month`
  }
  if (part.count > part.total) return `${part.count - part.total} extra`
  if (part.count === part.total) return 'Done'
  return `${Math.floor((part.count / part.total) * 100)}% there`
}

function goalCard(ctx, y, height, { stage, kind, part, colour, gold }) {
  const c = pictureColours()
  const middle = WIDTH / 2
  glowCard(ctx, y, height, colour, gold ?? colour)
  icon(ctx, ICONS[kind], PAD + INNER - 30, y + 12, colour)

  const kickoff = stage === 'kickoff'
  // the number, name, bar and note together, centred in the card
  let at = y + (height - (kickoff ? 90 : 107)) / 2

  const big = String(kickoff ? part.total : part.count)
  const small = kickoff ? '' : ` / ${part.total}`
  const bigFont = `800 52px ${HEADING}`
  const smallFont = `600 20px ${HEADING}`
  ctx.font = bigFont
  const bigWidth = ctx.measureText(big).width
  ctx.font = smallFont
  const left = middle - (bigWidth + ctx.measureText(small).width) / 2
  text(ctx, big, left, at + 26, bigFont, colour)
  text(ctx, small, left + bigWidth, at + 34, smallFont, c.muted)
  at += 62

  spacedText(ctx, kind.toUpperCase(), middle, at, `700 13.5px ${BODY}`, c.text, 1.5)
  at += 16
  if (!kickoff) {
    const barX = PAD + 20
    const barW = INNER - 40
    box(ctx, barX, at, barW, 6, c.track, 3)
    const done = Math.min(1, part.count / part.total)
    if (done > 0) box(ctx, barX, at, Math.max(6, barW * done), 6, colour, 3)
    at += 17
  }
  text(ctx, note(stage, part), middle, at + 3, `12.5px ${BODY}`, c.muted, 'center')
}

async function draw({ year, stage, month, movies, seasons }, size) {
  // text must be measured in its own font
  await loadAssets()
    .then(() => Promise.all([`800 52px ${HEADING}`, `700 12px ${BODY}`].map((f) => document.fonts.load(f))))
    .catch(() => {})
  const c = pictureColours()
  const { canvas, ctx } = newCanvas(size.height)
  const { top, bottom } = frame(size)
  const post = size.id === 'post'
  const h = size.height

  filmStrip(ctx, [253, -20, 300, 40, 317, 63, 380, 80])
  filmStrip(ctx, [-20, h - 113, 43, h - 90, 70, h - 53, 83, h + 23])

  const wrapped = stage === 'wrap'
  const met = [movies, seasons].map((part) => wrapped && part.count >= part.total)
  const both = met[0] && met[1]
  const gold = GOLD[currentTheme()]

  const kicker = kickerFor(stage, { year, month, both })
  spacedText(ctx, kicker.toUpperCase(), WIDTH / 2, top + 6, `700 ${post ? 11 : 12.5}px ${HEADING}`, both ? gold : c.best, 2.2)
  text(ctx, TITLES[stage] ?? `Couch Goals '${String(year).slice(2)}`, WIDTH / 2, top + (post ? 32 : 38), `${post ? 32 : 40}px ${TITLE_SERIF}`, c.text, 'center')

  const spaceTop = top + (post ? 66 : 80)
  const spaceBottom = bottom - 24 // the line about first watches goes under the cards
  const height = Math.min(post ? 150 : 180, (spaceBottom - spaceTop - CARD_GAP) / 2)
  const y = spaceTop + (spaceBottom - spaceTop - height * 2 - CARD_GAP) / 2

  if (both) {
    const down = post ? 0 : 30 // the top stars follow the heading down
    for (const [x, at, r] of [[35, 67, 6], [326, 26, 8], [330, 87, 3], [20, 108, 3], [339, y + 190, 3], [17, y + 162, 4]]) {
      sparkle(ctx, x, at < y ? at + down : at, r, gold)
    }
  }

  const parts = [
    { kind: 'movies', part: movies, colour: c.movie },
    { kind: 'seasons', part: seasons, colour: c.series },
  ]
  parts.forEach((one, i) => {
    goalCard(ctx, y + i * (height + CARD_GAP), height, {
      ...one,
      stage,
      // only when one was reached: with both, the whole picture celebrates
      gold: met[i] && !both ? gold : null,
    })
  })

  text(ctx, 'First watches only.', WIDTH / 2, bottom - 8, `12px ${BODY}`, c.muted, 'center')
  drawFooter(ctx, size.height)
  return canvas
}

// progress as goalProgress gives it, plus stage and month. Returns 'shared', 'cancelled' or 'saved'
export async function shareGoal(progress) {
  return sendSized({
    draw: (size) => draw(progress, size),
    name: () => `cinepipe-${progress.year}-goal`,
  })
}

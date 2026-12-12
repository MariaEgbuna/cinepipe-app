// A year's drops as a picture: a wall of posters, without the notes
import {
  BODY, HEADING, HEIGHT, WIDTH,
  box, drawLogo, fit, loadFonts, newCanvas, pictureColours, sendPicture, text,
} from './shareImage'
import { loadPoster, poster } from './shareTop'

const PAD = 20
const TOP = 32
const INNER = WIDTH - PAD * 2
const BODY_TOP = TOP + 60 // below the logo and heading
const BODY_BOTTOM = HEIGHT - 42 // above the TMDB line
const MAX = 30 // tiles, the last one "+N more" if needed
const GAP = 7

// The poster size that fills the space best, for this many tiles
function layOut(tiles) {
  let best = { width: 0 }
  for (let cols = Math.min(2, tiles); cols <= 5; cols += 1) {
    const rows = Math.ceil(tiles / cols)
    const width = Math.min(
      (INNER - GAP * (cols - 1)) / cols,
      (BODY_BOTTOM - BODY_TOP - GAP * (rows - 1)) / rows / 1.5,
    )
    if (width > best.width) best = { width, cols, rows }
  }
  return best
}

// where a series was stopped, "S1 · 3/12", in a label on its poster
function stoppedAt(ctx, item, x, y, w) {
  if (item.type !== 'series') return
  const font = `600 8px ${BODY}`
  ctx.font = font
  const label = fit(ctx, `S${item.season} · ${item.watched}/${item.total ?? '?'}`, w - 8)
  const width = ctx.measureText(label).width + 8
  box(ctx, x + 3, y - 16, width, 13, 'rgba(0,0,0,0.72)', 3)
  text(ctx, label, x + 7, y - 9, font, '#f4f4f5')
}

async function draw(year, data) {
  const { dropped, rate } = data
  const shown = dropped.length > MAX ? dropped.slice(0, MAX - 1) : dropped
  const more = dropped.length - shown.length

  const [posters] = await Promise.all([
    Promise.all(shown.map((item) => loadPoster(item.poster))),
    // text must be measured in its own font
    loadFonts(),
  ])
  const c = pictureColours()
  const { canvas, ctx } = newCanvas()

  drawLogo(ctx, PAD, TOP, 44)
  text(ctx, "Didn't make the cut", PAD + 56, TOP + 13, `800 22px ${HEADING}`, c.text)
  text(ctx, `${year} · ${dropped.length} dropped · ${rate}% drop rate`, PAD + 56, TOP + 35, `12px ${BODY}`, c.muted)

  const { width, cols, rows } = layOut(shown.length + (more ? 1 : 0))
  const height = width * 1.5
  const left = (WIDTH - cols * width - (cols - 1) * GAP) / 2
  // any spare height is shared above and below the wall
  const startY = BODY_TOP + (BODY_BOTTOM - BODY_TOP - rows * height - (rows - 1) * GAP) / 2
  const at = (i) => [
    left + (i % cols) * (width + GAP),
    startY + Math.floor(i / cols) * (height + GAP),
  ]

  shown.forEach((item, i) => {
    const [x, y] = at(i)
    poster(ctx, posters[i], x, y, width, height)
    stoppedAt(ctx, item, x, y + height, width)
  })

  if (more) {
    const [x, y] = at(shown.length)
    box(ctx, x, y, width, height, c.card)
    text(ctx, `+${more}`, x + width / 2, y + height / 2 - 8, `700 15px ${HEADING}`, c.muted, 'center')
    text(ctx, 'more', x + width / 2, y + height / 2 + 9, `11px ${BODY}`, c.muted, 'center')
  }

  text(ctx, 'Posters from TMDB', WIDTH - PAD, HEIGHT - 28, `8px ${BODY}`, c.faint, 'right')
  return canvas
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareDropped(year, data) {
  return sendPicture(await draw(year, data), `cinepipe-dropped-${year}.png`)
}

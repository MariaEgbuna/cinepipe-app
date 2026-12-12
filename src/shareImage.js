export const WIDTH = 360
const SCALE = 3

// Every picture is 360 x 640, which at 3x is 1080 x 1920: an Instagram story.
// Instagram covers about the top 250px and bottom 340px of a story with its
// own bars (83px and 113px here; the margins are a little tighter than that
// so there is room, since the bars only cover the very edges), so text and posters stay between SAFE_TOP
// and SAFE_BOTTOM. Only the dark background runs to the edges. The top and
// bottom lists are the exception: see shareTop.js.
export const HEIGHT = 640
export const SAFE_TOP = 76
export const SAFE_BOTTOM = 548

export const HEADING = "'Plus Jakarta Sans', system-ui, sans-serif"
export const BODY = "'Inter', system-ui, sans-serif"
export const MONO = "'IBM Plex Mono', ui-monospace, monospace"

// the fonts have to be ready before the canvas can use them
export function loadFonts() {
  const fonts = [
    `800 40px ${HEADING}`,
    `800 22px ${HEADING}`,
    `700 16px ${HEADING}`,
    `600 13px ${HEADING}`,
    `14px ${BODY}`,
    `600 12px ${MONO}`,
  ]
  return Promise.allSettled(fonts.map((f) => document.fonts.load(f)))
}

export function newCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = HEIGHT * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#09090b'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  return { canvas, ctx }
}

export function box(ctx, x, y, w, h, colour, radius = 4) {
  ctx.fillStyle = colour
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

export function text(ctx, string, x, y, font, colour, align = 'left') {
  ctx.font = font
  ctx.fillStyle = colour
  ctx.textAlign = align
  ctx.fillText(string, x, y)
  ctx.textAlign = 'left'
}

// The CinePipe logo (the same shapes as public/favicon.svg), `size` pixels wide
export function drawLogo(ctx, x, y, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 64, size / 64)
  box(ctx, 0, 0, 64, 64, '#ffc72c', 14)
  ctx.strokeStyle = '#0b0b0f'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 9
  ctx.stroke(new Path2D('M44 20 A17 17 0 1 0 44 44'))
  ctx.lineWidth = 2
  ctx.fillStyle = '#0b0b0f'
  const play = new Path2D('M28 24 L42 32 L28 40 Z')
  ctx.fill(play)
  ctx.stroke(play)
  ctx.restore()
}

// Cuts a line short with ... if it is wider than the space
export function fit(ctx, line, width) {
  if (ctx.measureText(line).width <= width) return line
  let short = line
  while (short && ctx.measureText(`${short}...`).width > width) {
    short = short.slice(0, -1)
  }
  return `${short.trimEnd()}...`
}

// Splits text into at most `max` lines, ending with ... if it needs more
export function wrap(ctx, string, width, max = 2) {
  const lines = []
  let current = ''
  for (const word of string.split(' ')) {
    const next = current ? `${current} ${word}` : word
    if (!current || ctx.measureText(next).width <= width) {
      current = next
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  const shown = lines.slice(0, max)
  if (lines.length > max) shown[max - 1] += '...'
  return shown.map((line) => fit(ctx, line, width))
}

function download(file) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Returns 'shared', 'cancelled' or 'saved'
export async function sendPicture(canvas, fileName) {
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No picture'))),
      'image/png',
    ),
  )
  const file = new File([blob], fileName, { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      // closing the share menu is not a failure
      if (error.name === 'AbortError') return 'cancelled'
    }
  }
  download(file)
  return 'saved'
}
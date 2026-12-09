// What the share pictures have in common. They are drawn on a canvas, then the
// phone's share menu opens. Where there is no share menu (or the site is not
// on HTTPS), the picture is downloaded instead.

export const WIDTH = 360
const SCALE = 3

export const HEADING = "'Plus Jakarta Sans', system-ui, sans-serif"
export const BODY = "'Inter', system-ui, sans-serif"
export const MONO = "'IBM Plex Mono', ui-monospace, monospace"

// the fonts have to be ready before the canvas can use them
export function loadFonts() {
  const fonts = [
    `800 40px ${HEADING}`,
    `800 22px ${HEADING}`,
    `600 13px ${HEADING}`,
    `14px ${BODY}`,
    `600 12px ${MONO}`,
  ]
  return Promise.allSettled(fonts.map((f) => document.fonts.load(f)))
}

export function newCanvas(height) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#09090b'
  ctx.fillRect(0, 0, WIDTH, height)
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

// "CinePipe" with Pipe in yellow
export function drawBrand(ctx, x, y) {
  ctx.font = `800 22px ${HEADING}`
  ctx.fillStyle = '#f4f4f5'
  ctx.fillText('Cine', x, y)
  const cine = ctx.measureText('Cine').width
  ctx.fillStyle = '#ffd23f'
  ctx.fillText('Pipe', x + cine, y)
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

// Draws your top 10 as a picture, then opens the phone's share menu.
// Where there is no share menu (or the site is not on HTTPS), the picture
// is downloaded instead.

const WIDTH = 360
const SCALE = 3
const ROW = 52
const TOP = 96

const HEADING = "'Plus Jakarta Sans', system-ui, sans-serif"
const BODY = "'Inter', system-ui, sans-serif"
const MONO = "'IBM Plex Mono', ui-monospace, monospace"

// A poster that can be drawn into a picture, or null if it will not load.
// The '?share' keeps the browser from reusing the copy already on screen,
// which was not loaded with permission to draw it.
function loadPoster(path) {
  if (!path) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    const done = (result) => {
      clearTimeout(timer)
      resolve(result)
    }
    // don't keep the share button waiting on a slow poster
    const timer = setTimeout(() => done(null), 4000)
    img.crossOrigin = 'anonymous'
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = `https://image.tmdb.org/t/p/w154${path}?share`
  })
}

// Cuts a long name short with ...
function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text
  let short = text
  while (short && ctx.measureText(`${short}...`).width > width) {
    short = short.slice(0, -1)
  }
  return `${short.trimEnd()}...`
}

function box(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 4)
  ctx.fill()
}

async function drawTop(heading, rows) {
  const [posters] = await Promise.all([
    Promise.all(rows.map((r) => loadPoster(r.poster))),
    // the fonts have to be ready before the canvas can use them
    Promise.allSettled(
      [`800 22px ${HEADING}`, `14px ${BODY}`, `600 12px ${MONO}`].map((f) =>
        document.fonts.load(f),
      ),
    ),
  ])

  const height = TOP + rows.length * ROW + 40
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'middle'

  ctx.fillStyle = '#09090b'
  ctx.fillRect(0, 0, WIDTH, height)

  ctx.font = `800 22px ${HEADING}`
  ctx.fillStyle = '#f4f4f5'
  ctx.fillText('Cine', 22, 40)
  const cine = ctx.measureText('Cine').width
  ctx.fillStyle = '#ffd23f'
  ctx.fillText('Pipe', 22 + cine, 40)
  ctx.font = `14px ${BODY}`
  ctx.fillStyle = '#a1a1aa'
  ctx.fillText(heading, 22, 68)

  rows.forEach((row, i) => {
    const y = TOP + i * ROW
    const middle = y + 22

    ctx.font = `12px ${MONO}`
    ctx.fillStyle = '#a1a1aa'
    ctx.fillText(String(i + 1), 22, middle)

    if (posters[i]) ctx.drawImage(posters[i], 48, y, 30, 44)
    else box(ctx, 48, y, 30, 44, '#27272a')

    ctx.font = `700 13px ${HEADING}`
    ctx.fillStyle = '#f4f4f5'
    ctx.fillText(fit(ctx, row.name, 196), 90, middle)

    box(ctx, 298, middle - 10, 40, 20, '#ffd23f')
    ctx.font = `600 12px ${MONO}`
    ctx.fillStyle = '#111111'
    ctx.textAlign = 'center'
    ctx.fillText(row.rating, 318, middle + 1)
    ctx.textAlign = 'left'
  })

  ctx.font = `9px ${BODY}`
  ctx.fillStyle = '#71717a'
  ctx.fillText('Posters from TMDB', 22, height - 18)

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No picture'))),
      'image/png',
    ),
  )
}

function download(file) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Returns 'shared', 'cancelled' or 'saved'
export async function shareTop({ heading, rows, fileName }) {
  const blob = await drawTop(heading, rows)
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

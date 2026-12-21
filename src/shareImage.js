import { currentTheme } from './theme'

export const WIDTH = 360
const SCALE = 3

// Pictures are 360 wide and drawn at 3x, so 1080 across. The tallest is 540,
// which makes 1080 x 1620: a Pin (2:3). A Post (4:5) is 450, or 1080 x 1350.

export const HEADING = "'Plus Jakarta Sans', system-ui, sans-serif"
export const BODY = "'Inter', system-ui, sans-serif"
export const MONO = "'IBM Plex Mono', ui-monospace, monospace"
// the big titles on the new pictures. Each picture can have its own serif.
export const TITLE_SERIF = "'DM Serif Display', Georgia, serif"

// A canvas cannot read the page's CSS colours, so the pictures have their own.
// movie and series are for words and numbers; the filled blocks and bars keep
// the colours passed in by the page.
const PALETTES = {
  dark: {
    bg: '#111113', card: '#1b1b1f', text: '#f4f4f5', muted: '#a1a1aa', faint: '#71717a',
    placeholder: '#27272a', track: '#303036', emptyBar: '#3a3a44',
    line: '#3a3a42', rule: '#2a2a30',
    movie: '#8ea2ff', series: '#2fc4c2', best: '#2fd1c2', worst: '#fb7b7b', barFade: 0.4,
  },
  light: {
    bg: '#fbfbfa', card: '#ffffff', cardEdge: '#e4e4e0', text: '#18181b', muted: '#52525b', faint: '#71717a',
    placeholder: '#e4e4e7', track: '#e5e4df', emptyBar: '#dcdad3',
    line: '#d4d3cd', rule: '#e7e6e1',
    movie: '#4453c9', series: '#017372', best: '#12807a', worst: '#bd2626', barFade: 0.65,
  }
}

// Read when a picture is made, so it matches what is on screen
export function pictureColours() {
  return PALETTES[currentTheme()]
}

let logo = null

// signs every picture, so a repost still leads back
export function drawHandle(ctx, y) {
  text(ctx, '@thecineinks', WIDTH - 20, y, `600 9px ${MONO}`, pictureColours().muted, 'right')
}

// The new signature: the logo and the handle together, at the bottom right.
// height is the picture's height, so it sits the same way in every size.
export function drawFooter(ctx, height) {
  const font = `600 9.5px ${BODY}`
  const y = height - 26
  const right = WIDTH - 26
  ctx.font = font
  const handleWidth = ctx.measureText('@thecineinks').width
  text(ctx, '@thecineinks', right, y, font, pictureColours().muted, 'right')
  drawLogo(ctx, right - handleWidth - 7 - 20, y - 10, 20)
}

// Small capitals with wide spacing, centred on x (or starting at x when align is 'left'). A canvas has no spacing of
// its own that every browser understands, so each letter is placed by hand.
export function spacedText(ctx, string, x, y, font, colour, tracking = 2, align = 'center') {
  ctx.font = font
  const letters = [...string]
  const widths = letters.map((letter) => ctx.measureText(letter).width)
  const total = widths.reduce((sum, w) => sum + w, 0) + tracking * (letters.length - 1)
  let at = align === 'left' ? x : x - total / 2
  letters.forEach((letter, i) => {
    text(ctx, letter, at, y, font, colour)
    at += widths[i] + tracking
  })
}

// the fonts and the logo have to be ready before the canvas can use them
export function loadAssets() {
  logo ??= Object.assign(new Image(), { src: '/icon-192.png' })
  const fonts = [
    `800 40px ${HEADING}`,
    `800 22px ${HEADING}`,
    `700 16px ${HEADING}`,
    `600 13px ${HEADING}`,
    `14px ${BODY}`,
    `600 12px ${MONO}`,
    `400 27px ${TITLE_SERIF}`,
    `500 10px ${BODY}`,
    `700 10px ${HEADING}`,
  ]
  return Promise.allSettled([logo.decode(), ...fonts.map((f) => document.fonts.load(f))])
}

// Each picture passes the height of its shape
export function newCanvas(height) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  // posters are shrunk to fit, so ask for the best shrinking the browser has
  ctx.imageSmoothingQuality = 'high'
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = pictureColours().bg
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

// The CinePipe logo, `size` pixels wide. loadAssets gets the picture ready.
export function drawLogo(ctx, x, y, size) {
  ctx.drawImage(logo, x, y, size, size)
}

// A card behind part of a picture. In the light look it has a thin edge, so it
// does not fade into the near-white background.
export function cardBox(ctx, x, y, w, h, radius = 4) {
  const { card, cardEdge } = pictureColours()
  box(ctx, x, y, w, h, card, radius)
  if (!cardEdge) return
  ctx.strokeStyle = cardEdge
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, radius)
  ctx.stroke()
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

// A poster that would not download, after trying twice. The picture is not
// made at all, since it would go out with a grey box where the poster belongs.
export class PosterError extends Error {}

// What to tell the person when a picture could not be made
export function shareFailure(error) {
  return error instanceof PosterError
    ? "A poster didn't load. Check your connection and try again."
    : 'Could not make the picture. Please try again.'
}

function download(file) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

async function toFile({ canvas, fileName }) {
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No picture'))),
      'image/png',
    ),
  )
  return new File([blob], fileName, { type: 'image/png' })
}

function element(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

// Shows the finished pictures with Download and Share. The share menu of an
// installed app may have no way to save to the gallery, so Download is its own
// button. Sharing from a fresh tap also works when the posters were slow.
// choices, when given, is rows of buttons and make(values), which draws the
// pictures again. Each row has options, a list of { id, label }, and value, the
// id already drawn. make gets one id for each row, in order.
// Returns 'shared', 'cancelled' or 'saved'
function showPictures(first, choices) {
  return new Promise((resolve) => {
    let result = 'cancelled'
    let files = first
    let urls = []
    let many = files.length > 1
    let save = null // the Download button, made below
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent)

    const note = element('p', {
      className: 'note',
      textContent: isApple ? 'On iPhone, tap Share, then Save Image, to add to Photos.' : '',
    })
    note.setAttribute('role', 'status')

    const previews = element(
      'div',
      { className: many ? 'picture-previews many' : 'picture-previews' },
    )
    function show(next) {
      urls.forEach((url) => URL.revokeObjectURL(url))
      files = next
      // a new size or look can make more or fewer pictures
      many = files.length > 1
      previews.className = many ? 'picture-previews many' : 'picture-previews'
      if (save) save.textContent = many ? `Download all ${files.length}` : 'Download'
      urls = files.map((file) => URL.createObjectURL(file))
      previews.replaceChildren(
        ...urls.map((url, i) => element('img', { src: url, alt: `Picture ${i + 1}` })),
      )
    }
    show(files)

    save = element('button', {
      type: 'button',
      className: 'picture-btn',
      textContent: many ? `Download all ${files.length}` : 'Download',
    })
    save.onclick = async () => {
      result = 'saved'
      save.disabled = true
      for (const file of files) {
        download(file)
        // phones can skip downloads that start all at once
        if (many) await new Promise((done) => setTimeout(done, 400))
      }
      dialog.close()
    }

    const actions = element('div', { className: 'picture-actions' }, save)
    // not every browser can share files, or this many
    let share = null
    if (navigator.canShare?.({ files })) {
      share = element('button', {
        type: 'button',
        className: 'picture-btn quiet',
        textContent: 'Share',
      })
      share.onclick = async () => {
        try {
          await navigator.share({ files })
          result = 'shared'
          dialog.close()
        } catch (error) {
          // closing the share menu is not a failure
          if (error.name !== 'AbortError') {
            note.textContent = 'Sharing did not work. Use Download instead.'
          }
        }
      }
      actions.append(share)
    }

    const values = choices?.rows.map((row) => row.value)
    const pickers = (choices?.rows ?? []).map((row, r) => {
      const picker = element('div', { className: 'picture-choices' })
      row.options.forEach((option) => {
        const button = element('button', { type: 'button', textContent: option.label })
        button.setAttribute('aria-pressed', String(option.id === row.value))
        button.onclick = async () => {
          const buttons = [
            ...pickers.flatMap((p) => [...p.children]),
            save,
            ...(share ? [share] : []),
          ]
          buttons.forEach((b) => (b.disabled = true))
          note.textContent = ''
          try {
            const next = values.with(r, option.id)
            show(await Promise.all((await choices.make(next)).map(toFile)))
            values[r] = option.id
            ;[...picker.children].forEach((b) =>
              b.setAttribute('aria-pressed', String(b === button)),
            )
          } catch (error) {
            note.textContent = shareFailure(error)
          }
          buttons.forEach((b) => (b.disabled = false))
        }
        picker.append(button)
      })
      return picker
    })

    const close = element('button', { type: 'button', className: 'close', textContent: '\u00d7' })
    close.setAttribute('aria-label', 'Close')
    close.onclick = () => dialog.close()

    const parts = [close, ...pickers, previews, note, actions]
    const dialog = element('dialog', { className: 'picture-dialog' }, ...parts)
    dialog.setAttribute('aria-label', many ? 'Your pictures' : 'Your picture')
    dialog.onclick = (e) => e.target === dialog && dialog.close()
    dialog.onclose = () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      dialog.remove()
      resolve(result)
    }
    document.body.append(dialog)
    dialog.showModal()
  })
}

// pictures: a list of { canvas, fileName }
export async function sendPictures(pictures, choices) {
  return showPictures(await Promise.all(pictures.map(toFile)), choices)
}

// The title's wide image across the top of its picture, fading into the page.
// Sharp on a Pin with room above the writing, and a soft blur otherwise.
import { WIDTH, pictureColours } from './shareImage'
import { loadPoster } from './shareTop'
import { currentTheme } from './theme'

// how strong the image is, in each look
const STRENGTH = { sharp: { light: 1, dark: 0.75 }, soft: { light: 0.4, dark: 0.34 } }
const SHARP_ROOM = 130 // a sharp image needs this much above the writing
const SOFT_END = 180 // where a blurred image has faded right out
const SMALL_W = 180 // the blur is done on a small copy
const RADIUS = 4
const WAIT = 8000 // the picture can do without it, so one short try

// Never stops a picture from being made: no image, or one that will not
// download, gives the plain background
export async function loadBackdrop(path, size = 'w1280') {
  try {
    return await loadPoster(path, size, { tries: 1, wait: WAIT })
  } catch {
    return null
  }
}

// One pass of a box blur, across (step 1) or down (step = the width)
function boxPass(from, to, lines, length, lineStep, step) {
  for (let line = 0; line < lines; line += 1) {
    for (let channel = 0; channel < 4; channel += 1) {
      const start = line * lineStep * 4 + channel
      // the pixel at i, holding the edge colour past either end
      const at = (i) => from[start + Math.min(length - 1, Math.max(0, i)) * step * 4]
      let sum = 0
      for (let i = -RADIUS; i <= RADIUS; i += 1) sum += at(i)
      for (let i = 0; i < length; i += 1) {
        to[start + i * step * 4] = sum / (RADIUS * 2 + 1)
        sum += at(i + RADIUS + 1) - at(i - RADIUS)
      }
    }
  }
}

// Blurred by hand, since not every phone browser supports a canvas blur
function blurred(img) {
  const canvas = document.createElement('canvas')
  canvas.width = SMALL_W
  canvas.height = Math.round((SMALL_W * img.naturalHeight) / img.naturalWidth)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const { width, height } = canvas
  ctx.drawImage(img, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height)
  const spare = new Uint8ClampedArray(pixels.data.length)
  // three rounds of a box blur look smooth
  for (let round = 0; round < 3; round += 1) {
    boxPass(pixels.data, spare, height, width, width, 1)
    boxPass(spare, pixels.data, width, height, 1, width)
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

// Call before anything else is drawn. writingTop is where the first words
// beside the poster start.
export function drawBackdrop(ctx, img, look, writingTop) {
  if (!img) return
  const full = (WIDTH * img.naturalHeight) / img.naturalWidth
  const sharp = look === 'pin' && writingTop >= SHARP_ROOM
  // a sharp image is gone before the writing starts
  const end = Math.round(Math.min(full, sharp ? writingTop : SOFT_END))
  const start = end * (sharp ? 0.45 : 0.3)
  const { bg } = pictureColours()

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, WIDTH, end)
  ctx.clip()
  ctx.globalAlpha = STRENGTH[sharp ? 'sharp' : 'soft'][currentTheme()]
  ctx.drawImage(sharp ? img : blurred(img), 0, 0, WIDTH, full)
  ctx.restore()
  // the page colour, from clear to solid on a gentle curve
  const fade = ctx.createLinearGradient(0, start, 0, end)
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8
    const solid = Math.round(t * t * (3 - 2 * t) * 255)
    fade.addColorStop(t, `${bg}${solid.toString(16).padStart(2, '0')}`)
  }
  ctx.fillStyle = fade
  // one past the end, so no line of the image shows under the fade
  ctx.fillRect(0, start, WIDTH, end + 1 - start)
}

import { useEffect, useState } from 'react'

// the smallest useful poster: only its colour is needed
const TMDB_SMALL = 'https://image.tmdb.org/t/p/w92'

// The colour of a poster, made a little richer. Pixels with more colour count
// for more, so a mostly black or grey poster still gives its own tint.
export function glowColour(img) {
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

// colours already worked out, so a title opened again has its glow at once
const known = new Map()

// The colour of a poster on the page, or null until it is known. With no
// picture, or one that will not load, it stays null.
export function usePosterColour(path) {
  // only here to draw again once a new colour is ready
  const [, setLoaded] = useState(null)

  useEffect(() => {
    if (!path || known.has(path)) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      known.set(path, glowColour(img))
      setLoaded(path)
    }
    // its own address, so a copy saved without permission to read it is not reused
    img.src = `${TMDB_SMALL}${path}?glow`
    return () => {
      img.onload = null
    }
  }, [path])

  return known.get(path) ?? null
}

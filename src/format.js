export function formatRuntime(mins) {
  if (!mins) return null
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h${m}m`
}

export function formatDate(isoDate) {
  if (!isoDate) return null
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function statusClass(status) {
  return `chip chip-${String(status).toLowerCase().replace(/\s+/g, '-')}`
}

// 9.5 -> "9.5", 9 -> "9.0", 9.25 -> "9.25", null -> "-"
export function formatRating(value) {
  if (value === null || value === undefined) return '-'
  const n = Number(value)
  return Number.isInteger(n * 10) ? n.toFixed(1) : n.toFixed(2)
}

// 1 -> "+1.0", -0.5 -> "-0.5", 0 -> "0.0", null -> null
export function formatChange(value) {
  if (value === null || value === undefined) return null
  const n = Number(value)
  const text = formatRating(Math.abs(n))
  if (n > 0) return `+${text}`
  if (n < 0) return `-${text}`
  return text
}

// Picks the colour class for a change figure
export function changeClass(value) {
  const n = Number(value)
  if (value === null || value === undefined || n === 0) return 'delta same'
  return n > 0 ? 'delta up' : 'delta down'
}
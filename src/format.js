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

// "6 Nov 2026" for one day. For a range, the parts that repeat are dropped:
// "6 - 9 Nov 2026", "6 Nov - 4 Dec 2026", "30 Dec 2025 - 3 Jan 2026"
export function formatDateRange(start, end) {
  if (!start) return null
  if (!end || String(end).slice(0, 10) === String(start).slice(0, 10)) {
    return formatDate(start)
  }
  const [y1, m1, d1] = String(start).slice(0, 10).split('-').map(Number)
  const [y2, m2, d2] = String(end).slice(0, 10).split('-').map(Number)
  const month = (m) =>
    new Date(2000, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' })
  if (y1 !== y2) return `${formatDate(start)} - ${formatDate(end)}`
  if (m1 !== m2) return `${d1} ${month(m1)} - ${d2} ${month(m2)} ${y1}`
  return `${d1} - ${d2} ${month(m1)} ${y1}`
}

// What the app calls a status. For movies, Pending reads "Unwatched" and
// Pre-Watched reads "Pre-logged", to match the pill. The database values
// stay the same, so filters and queries keep working.
export function statusLabel(status, isMovie) {
  if (!isMovie) return status
  if (status === 'Pending') return 'Unwatched'
  if (status === 'Pre-Watched') return 'Pre-logged'
  return status
}

// The colour of a status dot: finished in green, watching in blue, not
// started in grey
export function statusTone(status, isMovie) {
  if (['Finished', 'Caught Up', 'Pre-Watched'].includes(status)) return 'done'
  if (['Watching', 'Ongoing', 'Rewatching'].includes(status)) return 'watching'
  // for a series, Pending means seasons are left to catch up on
  if (status === 'Pending' && !isMovie) return 'watching'
  if (status === 'Dropped') return 'dropped'
  if (status === 'On-Hold') return 'hold'
  return 'unseen'
}

// 9.5 -> "9.5", 9 -> "9.0", 9.25 -> "9.25", 10 -> "10", null -> "-"
export function formatRating(value) {
  if (value === null || value === undefined) return '-'
  const n = Number(value)
  const text = Number.isInteger(n * 10) ? n.toFixed(1) : n.toFixed(2)
  // a full 10 has nothing to add after the point
  return Number(text) === 10 ? '10' : text
}

// An average, always to one decimal first: 7.86 -> "7.9", 9.96 -> "10"
export const formatAverage = (value) => formatRating(Number(value).toFixed(1))

// 1 -> "+1.0", -0.5 -> "-0.5", 0 -> "0.0", null -> null
export function formatChange(value) {
  if (value === null || value === undefined) return null
  const n = Number(value)
  const text = formatRating(Math.abs(n))
  if (n > 0) return `+${text}`
  if (n < 0) return `-${text}`
  return text
}

// 2 -> "S02"
export const seasonCode = (n) => `S${String(n).padStart(2, '0')}`

// 1234 -> "1,234"
export const formatNumber = (n, digits = 0) =>
  n.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })

// A name made safe for a file name: "Bob's Burgers" -> "bob-s-burgers"
export const slug = (text) =>
  String(text ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

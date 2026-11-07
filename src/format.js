export function formatRuntime(mins) {
  if (!mins) return null
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h${m}m`
}

export function statusClass(status) {
  return `chip chip-${String(status).toLowerCase().replace(/\s+/g, '-')}`
}
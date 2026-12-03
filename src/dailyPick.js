// One recommendation a day

const STORE = 'cinepipe-daily-pick'

// "2026-12-03", in your own time zone
export function dayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// A small, repeatable number for a piece of text (FNV-1a, then mixed so
// that neighbouring dates give unrelated results)
function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

// The same day and pool always give the same title, on any device
export function pickForDay(pool, day) {
  let best = null
  let lowest = Infinity
  for (const item of pool) {
    const value = hash(`${day}|${item.key}`)
    if (value < lowest) {
      best = item
      lowest = value
    }
  }
  return best
}

// Today's title. It is also remembered in this browser, so it stays put
// if your lists or ratings change during the day.
export function dailyPick(pool, titles, day = dayKey()) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE))
    if (saved?.day === day && titles.has(saved.key)) return titles.get(saved.key)
  } catch {
    // storage is blocked or unreadable: work it out again
  }
  const pick = pickForDay(pool, day)
  if (pick) {
    try {
      localStorage.setItem(STORE, JSON.stringify({ day, key: pick.key }))
    } catch {
      // not being able to save is fine
    }
  }
  return pick
}
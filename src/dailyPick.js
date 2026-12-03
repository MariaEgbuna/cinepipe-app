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

// The first day of the pick history, and how long a title sits out
const FIRST_DAY = '2026-12-01'
const REST_DAYS = 14
// A movie longer than this is saved for the weekend
const LONG_MOVIE = 120

// Weekdays get movies of up to two hours. Weekends get series and longer
// movies. If nothing fits, anything can be picked.
function suited(pool, day) {
  const weekend = [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay())
  const fits = pool.filter((item) => {
    const long = item.type === 'series' || item.runtime_mins > LONG_MOVIE
    return long === weekend
  })
  return fits.length > 0 ? fits : pool
}

function lowestFor(list, day) {
  let best = null
  let lowest = Infinity
  for (const item of list) {
    const value = hash(`${day}|${item.key}`)
    if (value < lowest) {
      best = item
      lowest = value
    }
  }
  return best
}

// Works through every day up to this one, so a title picked in the last 14
// days is skipped. The same day and pool give the same title on any device.
// With too few titles to choose from, the one picked longest ago comes back.
export function pickForDay(pool, day) {
  const lastPicked = new Map()
  const date = new Date(`${FIRST_DAY}T12:00:00Z`)
  const end = new Date(`${day}T12:00:00Z`)
  let pick = null
  for (let n = 0; date <= end; n++) {
    const today = date.toISOString().slice(0, 10)
    const choices = suited(pool, today)
    let rested = choices.filter(
      (item) => n - (lastPicked.get(item.key) ?? -Infinity) > REST_DAYS,
    )
    if (rested.length === 0 && choices.length > 0) {
      const oldest = Math.min(...choices.map((item) => lastPicked.get(item.key)))
      rested = choices.filter((item) => lastPicked.get(item.key) === oldest)
    }
    pick = lowestFor(rested, today)
    if (pick) lastPicked.set(pick.key, n)
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return pick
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
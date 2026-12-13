// One recommendation a day

// Today's date in Lagos ("2026-12-13"), the same clock the database uses,
// so every device agrees on which day it is
export function lagosDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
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

// Chooses a title for a day, skipping what was really shown lately.
// history holds earlier saved picks: { pick_date, media_type, code }.
// With too few titles to choose from, the one shown longest ago comes back.
export function choosePick(pool, history, day = lagosDay()) {
  // The last date each title was shown (history is oldest first)
  const lastShown = new Map(
    history
      .filter((row) => row.pick_date < day)
      .map((row) => [`${row.media_type}:${row.code}`, row.pick_date]),
  )
  const choices = suited(pool, day)
  let rested = choices.filter((item) => !lastShown.has(item.key))
  if (rested.length === 0 && choices.length > 0) {
    // every choice has been shown, so take the oldest
    const oldest = choices.map((item) => lastShown.get(item.key)).sort()[0]
    rested = choices.filter((item) => lastShown.get(item.key) === oldest)
  }
  return lowestFor(rested, day)
}

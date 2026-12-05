// Your highest-rated movies and seasons.
// Each one counts once, with the latest rating you gave it,
// so a rewatch that changed your mind changes its place.

const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

const newestFirst = (a, b) =>
  watchDate(b).localeCompare(watchDate(a)) || b.log_id - a.log_id

// The years you rated something in, newest first
export function ratedYears(watches) {
  const rated = watches.filter((w) => w.rating !== null)
  return [...new Set(rated.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()
}

// The watches of one year, or all of them when no year is given
export function inYear(watches, year) {
  return year ? watches.filter((w) => watchDate(w).startsWith(year)) : watches
}

export function topRated(watches, type, count = 20) {
  const latest = new Map()
  const rated = watches
    .filter((w) => w.media_type === type && w.rating !== null)
    .sort(newestFirst)
  for (const w of rated) {
    const key = `${w.code}-${w.season_no}`
    if (!latest.has(key)) latest.set(key, w)
  }
  return [...latest.values()]
    .sort((a, b) => b.rating - a.rating || newestFirst(a, b))
    .slice(0, count)
}

// Your best and worst rated movies and series.
// Each movie or season counts once, with the latest rating you gave it.
// A series gets the average of its seasons.
// Rewatches are left out unless you ask for them.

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

// One entry per movie or series, best first (or worst first):
// { watch (the newest one), rating, seasons: [1, 2] or [] for a movie }
export function topRated(watches, type, worst = false, count = 10) {
  const titles = new Map()
  const rated = watches
    .filter((w) => w.media_type === type && w.rating !== null)
    .sort(newestFirst)
  for (const w of rated) {
    if (!titles.has(w.code)) titles.set(w.code, { watch: w, seasons: new Map() })
    const { seasons } = titles.get(w.code)
    if (!seasons.has(w.season_no)) seasons.set(w.season_no, Number(w.rating))
  }
  return [...titles.values()]
    .map(({ watch, seasons }) => {
      const ratings = [...seasons.values()]
      const average = ratings.reduce((sum, r) => sum + r, 0) / ratings.length
      return {
        watch,
        average,
        // an average is shown to one decimal; a single rating stays as given
        rating: ratings.length > 1 ? Math.round(average * 10) / 10 : average,
        seasons: [...seasons.keys()]
          .filter((n) => n !== null)
          .sort((a, b) => a - b),
      }
    })
    .sort(
      (a, b) =>
        (worst ? a.average - b.average : b.average - a.average) ||
        newestFirst(a.watch, b.watch),
    )
    .slice(0, count)
}

// "S1, S2, S3". A long list is shortened to runs: "S1-S14", "S1-S4, S6"
export function seasonList(seasons) {
  if (seasons.length <= 5) return seasons.map((n) => `S${n}`).join(', ')
  const runs = []
  for (const n of seasons) {
    const run = runs.at(-1)
    if (run && n === run[1] + 1) run[1] = n
    else runs.push([n, n])
  }
  return runs
    .map(([a, b]) => (a === b ? `S${a}` : `S${a}-S${b}`))
    .join(', ')
}

// The colour of a rating, on the same bands as the database's score verdict
export function ratingColour(rating) {
  if (rating >= 8.5) return '#4ade80' // Excellent
  if (rating >= 7) return '#bef264' // Good
  if (rating >= 5) return '#facc15' // Average
  if (rating >= 3) return '#fb923c' // Subpar
  return '#f87171' // Poor
}

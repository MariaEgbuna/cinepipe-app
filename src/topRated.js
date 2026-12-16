import { currentTheme } from './theme'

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

const GOOD = 7 // the best list stops here
const POOR = 5 // the bottom list holds everything under this
const MIN_BOTTOM = 10 // and is filled up to this many from the next worst

// The lists on the Rankings page. Best: everything rated 7.0 or higher.
// Worst: everything under 5.0, but no fewer than the worst 10. Neither holds
// a title from the other. The rating compared is the one shown.
export function rankings(watches, type, worst = false) {
  const all = topRated(watches, type, worst, Infinity)
  if (!worst) return all.filter((t) => t.rating >= GOOD)
  const rest = all.filter((t) => t.rating < GOOD)
  const poor = rest.filter((t) => t.rating < POOR).length
  return rest.slice(0, Math.max(MIN_BOTTOM, poor))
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

// Which band a rating falls in, matching the database's score verdict
function ratingBand(rating) {
  if (rating >= 8.5) return 'excellent'
  if (rating >= 7) return 'good'
  if (rating >= 5) return 'average'
  if (rating >= 3) return 'subpar'
  return 'poor'
}

// Colours for the share picture, which follows the theme on screen
const PICTURE_COLOURS = {
  dark: {
    excellent: '#4ade80',
    good: '#bef264',
    average: '#facc15',
    subpar: '#fb923c',
    poor: '#f87171',
  },
  light: {
    excellent: '#157536',
    good: '#4a6b0c',
    average: '#855900',
    subpar: '#b0480a',
    poor: '#bd2626',
  },
}

export function ratingColour(rating) {
  return PICTURE_COLOURS[currentTheme()][ratingBand(rating)]
}

// The on-screen list follows the theme (colours are set in index.css)
export function ratingThemeColour(rating) {
  return `var(--rating-${ratingBand(rating)})`
}
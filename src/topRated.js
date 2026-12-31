import { currentTheme } from './theme'
import { newestFirst, watchDate } from './watchDate'

// Your best and worst rated movies and series.
// Each movie or season counts once, with the latest rating you gave it.
// A series gets the average of its seasons.
// Rewatches are left out unless you ask for them.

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
        // visitors' ratings have no dates, so their ties go A to Z
        (a.watch.tie ? a.watch.tie.localeCompare(b.watch.tie) : newestFirst(a.watch, b.watch)),
    )
    .slice(0, count)
}

const GOOD = 7 // the best list stops here
const POOR = 5.6 // the bottom list holds this and everything under it

// The lists on the Rankings page. Best: everything rated 7.0 or higher.
// Worst: everything rated 5.6 or lower, however few. The rating compared is
// the one shown. The bottom picture takes the first 10 of the worst list.
export function rankings(watches, type, worst = false) {
  return topRated(watches, type, worst, Infinity).filter((t) =>
    worst ? t.rating <= POOR : t.rating >= GOOD,
  )
}

// How many titles fall in each half point from 1 to 10 (1.0 to 1.4, 1.5 to
// 1.9 and so on, then 10). Every title counts once, rated as in Rankings.
// Pass one type to look at only movies or only series
export function ratingSpread(watches, types = ['movie', 'series']) {
  const counts = Array(19).fill(0)
  for (const type of types) {
    for (const { rating } of topRated(watches, type, false, Infinity)) {
      const at = Math.floor(rating * 2) - 2
      counts[Math.min(18, Math.max(0, at))] += 1
    }
  }
  return counts
}

// "S1, S2, S3". A long list is shortened to runs: "S1-S14", "S1-S4, S6"
export function seasonList(seasons) {
  if (seasons.length <= 5) return seasons.map((n) => `S${n}`).join(', ')
  return seasonRanges(seasons)
}

// Seasons that follow each other are joined: "S1-S2", "S4-S8", "S1-S2, S4"
export function seasonRanges(seasons) {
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

// The colour band a rating falls in: 8.0 and up, 6.5 and up, above 5.0, the rest
function ratingBand(rating) {
  if (rating >= 8) return 'great'
  if (rating >= 6.5) return 'good'
  if (rating > 5) return 'average'
  return 'poor'
}

// Colours for the share picture, which follows the theme on screen
const PICTURE_COLOURS = {
  dark: { great: '#2fc4c2', good: '#c79bff', average: '#facc15', poor: '#f87171' },
  light: { great: '#017372', good: '#7c3aad', average: '#b45309', poor: '#bd2626' },
}

export function ratingColour(rating) {
  return PICTURE_COLOURS[currentTheme()][ratingBand(rating)]
}

// The on-screen list follows the theme (colours are set in index.css)
export function ratingThemeColour(rating) {
  return `var(--rating-${ratingBand(rating)})`
}
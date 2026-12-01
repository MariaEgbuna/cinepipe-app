// What to watch next: shows to continue, and recommendations

import { watchDate } from './homeData'

// The same rule as Stats: a genre counts once it has this many ratings
const MIN_RATED = 3
// Shuffle draws from your best matches (a tie at the cut-off all get in)
const BEST_MOVIES = 20
const BEST_SERIES = 10

// For movies or series: your average for each genre with enough ratings,
// and the "favourites" among them, rated at least as high as your usual
function taste(genreRatings, mediaType) {
  const rows = genreRatings.filter(
    (g) => g.media_type === mediaType && Number(g.total_rated) >= MIN_RATED,
  )
  const rated = rows.reduce((sum, g) => sum + Number(g.total_rated), 0)
  const usual =
    rows.reduce((sum, g) => sum + Number(g.avg_rating) * Number(g.total_rated), 0) /
    rated
  const averages = new Map(rows.map((g) => [g.genre, Number(g.avg_rating)]))
  const favourites = new Set(
    // the tiny allowance stops rounding from dropping an exact match
    [...averages].filter(([, avg]) => avg >= usual - 1e-9).map(([genre]) => genre),
  )
  return { averages, favourites }
}

// Titles with at least one favourite genre. A title scores the average of
// its genres, so a weaker genre in the mix pulls it down.
function matches(titles, { averages, favourites }) {
  return titles.flatMap((title) => {
    const known = (title.genres ?? []).filter((g) => averages.has(g))
    const best = known
      .filter((g) => favourites.has(g))
      .sort((a, b) => averages.get(b) - averages.get(a))[0]
    if (!best) return []
    const score = known.reduce((sum, g) => sum + averages.get(g), 0) / known.length
    return [
      { ...title, score, reason: `You rate ${best} ${averages.get(best).toFixed(1)}` },
    ]
  })
}

function bestOf(list, count) {
  const sorted = [...list].sort((a, b) => b.score - a.score)
  if (sorted.length <= count) return sorted
  const cutOff = sorted[count - 1].score
  return sorted.filter((item) => item.score >= cutOff)
}

// movies and series should only hold titles you haven't started.
// With too few ratings to match anything, everything is offered, with no reason.
export function recommendationPool(movies, series, genreRatings) {
  const pool = [
    ...bestOf(matches(movies, taste(genreRatings, 'Movie')), BEST_MOVIES),
    ...bestOf(matches(series, taste(genreRatings, 'Series')), BEST_SERIES),
  ]
  return pool.length > 0
    ? { pool, byTaste: true }
    : { pool: [...movies, ...series], byTaste: false }
}

// Series with seasons left (Pending), the ones you watched most recently first.
// Anything already under Currently watching is left out.
export function toContinue(series, watches, watchingCodes = []) {
  const lastWatched = new Map()
  for (const w of watches) {
    if (w.media_type !== 'series') continue
    const date = watchDate(w)
    if (date > (lastWatched.get(w.code) ?? '')) lastWatched.set(w.code, date)
  }
  const watching = new Set(watchingCodes)
  return series
    .filter((s) => s.watch_status === 'Pending' && !watching.has(s.series_code))
    .sort(
      (a, b) =>
        (lastWatched.get(b.series_code) ?? '').localeCompare(
          lastWatched.get(a.series_code) ?? '',
        ) || a.title.localeCompare(b.title),
    )
}

// "1 / 4" (seasons finished / total) -> "Season 2 of 4"
export function nextSeason(progress) {
  const found = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(progress ?? '')
  if (!found) return progress ?? ''
  const done = Number(found[1])
  const total = Number(found[2])
  return done < total ? `Season ${done + 1} of ${total}` : progress
}

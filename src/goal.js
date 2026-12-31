// The sums behind the yearly goal

import { watchDate } from './watchDate'

// The year the goals began
const FIRST_YEAR = 2027

const days = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000

// today is a date in Lagos, like "2027-03-09". goals holds rows of
// { goal_year, movies, seasons }. Returns null if there are no targets.
export function goalProgress(watches, goals, today) {
  const year = Math.max(FIRST_YEAR, Number(today.slice(0, 4)))
  // a year with no targets of its own keeps the latest earlier ones
  const target = goals
    .filter((g) => g.goal_year <= year)
    .sort((a, b) => b.goal_year - a.goal_year)[0]
  if (!target) return null

  const started = today >= `${year}-01-01`
  // how far through the year we are, counting today
  const passed = started
    ? (days(`${year}-01-01`, today) + 1) / days(`${year}-01-01`, `${year + 1}-01-01`)
    : 0
  const finished = watches.filter(
    (w) => w.watch_status === 'Finished' && watchDate(w).startsWith(`${year}-`),
  )

  const part = (type, total) => {
    const ofType = finished.filter((w) => w.media_type === type)
    const count = ofType.filter((w) => !w.is_rewatch).length
    return {
      total,
      count,
      rewatches: ofType.length - count,
      // how many an even pace would have reached by today
      behind: Math.max(0, Math.floor(total * passed) - count),
    }
  }

  return {
    year,
    started,
    passed,
    movies: part('movie', target.movies),
    seasons: part('series', target.seasons),
  }
}

// Which goal picture today calls for: 'kickoff' in the year's first week while
// nothing counts yet, 'wrap' once both targets are reached or on the last day, else 'progress'
export function goalStage({ year, movies, seasons }, today) {
  const none = movies.count === 0 && seasons.count === 0
  if (none && today <= `${year}-01-07`) return 'kickoff'
  const both = movies.count >= movies.total && seasons.count >= seasons.total
  return both || today >= `${year}-12-31` ? 'wrap' : 'progress'
}

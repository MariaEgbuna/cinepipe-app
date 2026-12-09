// Grouping, filters and sorting for the Rewatch screen

// showing is the line above the list
export const FILTERS = [
  { id: 'changed', label: 'Changed', showing: 'changed ratings', outcomes: ['up', 'down'] },
  { id: 'up', label: 'Up', showing: 'ratings that went up', outcomes: ['up'] },
  { id: 'down', label: 'Down', showing: 'ratings that went down', outcomes: ['down'] },
  { id: 'same', label: 'Same', showing: 'ratings that stayed the same', outcomes: ['same'] },
  { id: 'none', label: 'No comparison', showing: 'titles with no comparison', outcomes: ['none'] },
]

export const SORTS = [
  { id: 'default', label: 'Default order' },
  { id: 'rise', label: 'Biggest rise' },
  { id: 'drop', label: 'Biggest drop' },
  { id: 'title', label: 'Title A to Z' },
]

const rated = (value) => value !== null && value !== undefined

// The ratings in order, and how far the last is from the first
function summary(ratings) {
  const trail = ratings.filter(rated).map(Number)
  if (trail.length < 2) return { trail, change: null, outcome: 'none' }
  // rounded, so 8.3 - 7.3 is exactly 1
  const change = Math.round((trail.at(-1) - trail[0]) * 100) / 100
  const outcome = change > 0 ? 'up' : change < 0 ? 'down' : 'same'
  return { trail, change, outcome }
}

// The database sends one row per movie rewatch. This makes one per movie.
export function groupMovies(rows) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row.movie_code)) groups.set(row.movie_code, [])
    groups.get(row.movie_code).push(row)
  }
  return [...groups].map(([code, list]) => {
    const inOrder = [...list].sort((a, b) => a.rewatch_no - b.rewatch_no)
    const last = inOrder.at(-1)
    return {
      code,
      title: last.title,
      poster_path: last.poster_path,
      year: last.year_released,
      rewatches: inOrder.length,
      dropped: last.verdict === 'Dropped',
      ...summary([inOrder[0].old_rating, ...inOrder.map((r) => r.new_rating)]),
    }
  })
}

// Series arrive as one row each, with the average before and after
export function seriesItems(rows) {
  return rows.map((row) => ({
    code: row.series_code,
    title: row.title,
    poster_path: row.poster_path,
    seasons: Number(row.seasons_compared),
    dropped: row.verdict === 'Dropped',
    ...summary([row.old_avg, row.new_avg]),
  }))
}

export function filterItems(items, id) {
  const filter = FILTERS.find((f) => f.id === id)
  return items.filter((item) => filter.outcomes.includes(item.outcome))
}

// Titles with nothing to compare go last. Ties keep the order they came in.
export function sortItems(items, sort) {
  if (sort === 'title') {
    return [...items].sort((a, b) => a.title.localeCompare(b.title))
  }
  if (sort !== 'rise' && sort !== 'drop') return items
  const direction = sort === 'rise' ? -1 : 1
  return [...items].sort((a, b) => {
    if (a.change === null || b.change === null) {
      return (a.change === null) - (b.change === null)
    }
    return (a.change - b.change) * direction
  })
}
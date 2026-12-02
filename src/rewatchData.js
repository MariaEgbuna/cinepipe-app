// Filters and sorting for the Rewatch screen

const NONE = 'No Rating To Compare'

export const OUTCOMES = [
  { id: 'all', label: 'All', verdicts: null },
  { id: 'up', label: 'Went up', verdicts: ['Went Up'] },
  { id: 'down', label: 'Went down', verdicts: ['Went Down'] },
  { id: 'same', label: 'No change', verdicts: ['No Change'] },
  { id: 'dropped', label: 'Dropped', verdicts: ['Dropped'] },
  { id: 'none', label: 'No rating', verdicts: [NONE] },
  // phones only: the three quieter outcomes under one chip
  { id: 'other', label: 'Other', verdicts: ['No Change', 'Dropped', NONE] },
]

// What each row of chips shows. Phones get fewer, so they fit without scrolling.
export const WIDE = ['all', 'up', 'down', 'same', 'dropped', 'none']
export const NARROW = ['all', 'up', 'down', 'other']

export const SORTS = [
  { id: 'default', label: 'Default' },
  { id: 'rise', label: 'Biggest rise' },
  { id: 'drop', label: 'Biggest drop' },
  { id: 'title', label: 'Title A to Z' },
]

function matches(item, id) {
  const outcome = OUTCOMES.find((o) => o.id === id)
  return !outcome?.verdicts || outcome.verdicts.includes(item.verdict)
}

export function filterByOutcome(items, id) {
  return items.filter((item) => matches(item, id))
}

// The chips to show, with how many each holds. A chip with nothing behind it
// is left out (All always stays).
export function outcomeCounts(items, ids) {
  return ids
    .map((id) => OUTCOMES.find((o) => o.id === id))
    .map((o) => ({ ...o, count: items.filter((item) => matches(item, o.id)).length }))
    .filter((o) => o.id === 'all' || o.count > 0)
}

// Rows with no change figure (nothing to compare, or dropped) go last.
// The sort is stable, so ties keep the order they came in.
export function sortRewatch(items, sort) {
  if (sort === 'title') {
    return [...items].sort((a, b) => a.title.localeCompare(b.title))
  }
  if (sort !== 'rise' && sort !== 'drop') return items
  const change = (item) =>
    item.change === null || item.change === undefined ? null : Number(item.change)
  const direction = sort === 'rise' ? -1 : 1
  return [...items].sort((a, b) => {
    const x = change(a)
    const y = change(b)
    if (x === null || y === null) return (x === null) - (y === null)
    return (x - y) * direction
  })
}

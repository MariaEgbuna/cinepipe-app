// Filters for the Rewatch screen, by how the rating changed

export const OUTCOMES = [
  { id: 'all', label: 'All', verdicts: null },
  { id: 'up', label: 'Went up', verdicts: ['Went Up'] },
  { id: 'down', label: 'Went down', verdicts: ['Went Down'] },
  { id: 'same', label: 'No change', verdicts: ['No Change'] },
  { id: 'dropped', label: 'Dropped', verdicts: ['Dropped'] },
  { id: 'none', label: 'No rating', verdicts: ['No Rating To Compare'] },
]

function matches(item, id) {
  const outcome = OUTCOMES.find((o) => o.id === id)
  return !outcome?.verdicts || outcome.verdicts.includes(item.verdict)
}

export function filterByOutcome(items, id) {
  return items.filter((item) => matches(item, id))
}

// Only outcomes that exist in the list, so there are no empty chips
export function outcomeCounts(items) {
  return OUTCOMES.map((o) => ({
    ...o,
    count: items.filter((item) => matches(item, o.id)).length,
  })).filter((o) => o.id === 'all' || o.count > 0)
}

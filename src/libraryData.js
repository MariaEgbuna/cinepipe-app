// Filtering and sorting for the Library

import { statusLabel } from './format'

export const NO_FILTERS = { genre: '', year: '', status: '' }

export const SORTS = [
  { id: 'title', label: 'Title A to Z' },
  { id: 'newest', label: 'Year: newest first' },
  { id: 'oldest', label: 'Year: oldest first' },
]

const unique = (values) => [
  ...new Set(values.filter((v) => v !== null && v !== undefined && v !== '')),
]

// The choices come from your own titles, so each one matches something.
// Statuses stay as the database spells them; the screen shows their labels.
export function filterOptions(items, isMovie = false) {
  return {
    genres: unique(items.flatMap((i) => i.genres ?? [])).sort((a, b) =>
      a.localeCompare(b),
    ),
    years: unique(items.map((i) => i.year_released)).sort((a, b) => b - a),
    statuses: unique(items.map((i) => i.watch_status)).sort((a, b) =>
      statusLabel(a, isMovie).localeCompare(statusLabel(b, isMovie)),
    ),
  }
}

export function filterItems(items, { genre, year, status }, search = '') {
  const term = search.trim().toLowerCase()
  return items.filter(
    (i) =>
      (!term || i.title.toLowerCase().includes(term)) &&
      (!genre || (i.genres ?? []).includes(genre)) &&
      (!year || String(i.year_released) === year) &&
      (!status || i.watch_status === status),
  )
}

// items arrive in title order, and titles from the same year stay that way.
// Titles with no year go last.
export function sortItems(items, sort) {
  if (sort === 'title') return items
  const direction = sort === 'newest' ? -1 : 1
  return [...items].sort((a, b) => {
    if (!a.year_released || !b.year_released) {
      return Number(!a.year_released) - Number(!b.year_released)
    }
    return (a.year_released - b.year_released) * direction
  })
}
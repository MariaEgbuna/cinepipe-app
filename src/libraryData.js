// Filtering and sorting for the Library

import { statusLabel } from './format'

export const NO_FILTERS = { genre: '', country: '', year: '', status: '' }

// short is shown beside the Movies / Series switch
export const SORTS = [
  { id: 'title', label: 'Name A to Z', short: 'A to Z' },
  { id: 'newest', label: 'Year: newest first', short: 'Newest first' },
  { id: 'oldest', label: 'Year: oldest first', short: 'Oldest first' },
]

const unique = (values) => [
  ...new Set(values.filter((v) => v !== null && v !== undefined && v !== '')),
]

const regions = new Intl.DisplayNames(['en'], { type: 'region' })

// "NG" reads "Nigeria". A code the browser cannot name is shown as it is.
export function countryName(code) {
  try {
    return regions.of(code) ?? code
  } catch {
    return code
  }
}

// The choices come from your own titles, so each one matches something.
// Statuses stay as the database spells them; the screen shows their labels.
export function filterOptions(items, isMovie = false) {
  return {
    genres: unique(items.flatMap((i) => i.genres ?? [])).sort((a, b) =>
      a.localeCompare(b),
    ),
    // '??' is how a title with no known country is saved
    countries: unique(items.map((i) => i.country))
      .filter((code) => code !== '??')
      .sort((a, b) => countryName(a).localeCompare(countryName(b))),
    years: unique(items.map((i) => i.year_released)).sort((a, b) => b - a),
    statuses: unique(items.map((i) => i.watch_status)).sort((a, b) =>
      statusLabel(a, isMovie).localeCompare(statusLabel(b, isMovie)),
    ),
  }
}

// The choices for a dropdown, starting with one that means "no filter"
export const choices = (all, values, label = String) => [
  { id: '', label: all },
  ...values.map((v) => ({ id: String(v), label: label(v) })),
]

export function filterItems(items, { genre, country, year, status }) {
  return items.filter(
    (i) =>
      (!genre || (i.genres ?? []).includes(genre)) &&
      (!country || i.country === country) &&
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

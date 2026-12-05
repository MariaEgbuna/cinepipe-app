import { useState } from 'react'
import { SORTS } from './libraryData'
import { statusLabel } from './format'

function Select({ label, value, onChange, all, choices }) {
  return (
    <label className="filter">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">{all}</option>}
        {choices.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  )
}

const plain = (values) => values.map((v) => ({ id: String(v), label: String(v) }))

// The search box and filters. On phones the filters sit behind an icon
// and slide up from the bottom.
export default function LibraryFilters({
  search,
  onSearch,
  options,
  filters,
  sort,
  onFilters,
  onSort,
  onClear,
  isMovie,
}) {
  const [open, setOpen] = useState(false)
  const active = Object.values(filters).filter(Boolean).length
  const set = (name) => (value) => onFilters({ ...filters, [name]: value })

  return (
    <div className="library-filters">
      <div className="search-row">
        <input
          className="search"
          type="search"
          aria-label="Search by title"
          placeholder="Search by title"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        <button
          type="button"
          className="filters-icon"
          aria-label={active > 0 ? `Filter and sort (${active} on)` : 'Filter and sort'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
          {active > 0 && <span className="filters-dot" />}
        </button>
      </div>
      {open && <div className="filters-shade" onClick={() => setOpen(false)} />}
      <div
        className={open ? 'filters-panel open' : 'filters-panel'}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        <Select
          label="Genre"
          value={filters.genre}
          onChange={set('genre')}
          all="All genres"
          choices={plain(options.genres)}
        />
        <Select
          label="Year"
          value={filters.year}
          onChange={set('year')}
          all="All years"
          choices={plain(options.years)}
        />
        <Select
          label="Status"
          value={filters.status}
          onChange={set('status')}
          all="Any status"
          choices={options.statuses.map((v) => ({
            id: String(v),
            label: statusLabel(v, isMovie),
          }))}
        />
        <Select label="Sort by" value={sort} onChange={onSort} choices={SORTS} />
        {active > 0 && (
          <button type="button" className="filters-clear" onClick={onClear}>
            Clear filters
          </button>
        )}
        <button type="button" className="filters-done" onClick={() => setOpen(false)}>
          Done
        </button>
      </div>
    </div>
  )
}
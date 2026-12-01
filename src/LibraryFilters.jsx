import { useState } from 'react'
import { SORTS } from './libraryData'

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

// On phones these sit behind a "Filter and sort" button
export default function LibraryFilters({
  options,
  filters,
  sort,
  onFilters,
  onSort,
  onClear,
}) {
  const [open, setOpen] = useState(false)
  const active = Object.values(filters).filter(Boolean).length
  const set = (name) => (value) => onFilters({ ...filters, [name]: value })

  return (
    <div className="library-filters">
      <div className="filters-bar">
        <button
          type="button"
          className="filters-button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Filter and sort{active > 0 ? ` (${active})` : ''}
        </button>
      </div>
      <div className={open ? 'filters-panel open' : 'filters-panel'}>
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
          choices={plain(options.statuses)}
        />
        <Select label="Sort by" value={sort} onChange={onSort} choices={SORTS} />
        {active > 0 && (
          <button type="button" className="filters-clear" onClick={onClear}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import './LogSheet.css'

// The button that opens the filters. The dot shows that something is filtered.
export function FilterButton({ filtered, onClick }) {
  return (
    <button
      type="button"
      className="filters-icon"
      aria-label={filtered ? 'Filter and sort (filtered)' : 'Filter and sort'}
      aria-haspopup="dialog"
      onClick={onClick}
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
      {filtered && <span className="filters-dot" />}
    </button>
  )
}

// A search box with the filter button beside it
export function SearchRow({ search, onSearch, placeholder, filtered, onFilter }) {
  return (
    <div className="search-row">
      <input
        className="search"
        type="search"
        aria-label="Search by title"
        placeholder={placeholder}
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <FilterButton filtered={filtered} onClick={onFilter} />
    </div>
  )
}

// The panel of dropdowns that slides up from the bottom. Changes apply
// straight away. Each field is { label, value, onChange, choices }.
export function FilterSheet({ fields, onClear, onClose }) {
  const dialog = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="log-sheet"
      aria-label="Filter and sort"
      onClose={onClose}
      // a tap on the dimmed area closes it
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="log-body">
        <div className="filter-head">
          <h2 className="log-title">Filter and sort</h2>
          <button type="button" className="filters-clear" onClick={onClear}>
            Clear
          </button>
        </div>
        <div className="filter-grid">
          {fields.map((field) => (
            <label key={field.label} className="filter">
              {field.label}
              <select value={field.value} onChange={(e) => field.onChange(e.target.value)}>
                {field.choices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button
          type="button"
          className="filters-done"
          onClick={() => dialog.current.close()}
        >
          Done
        </button>
      </div>
    </dialog>
  )
}

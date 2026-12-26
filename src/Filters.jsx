import { useEffect, useRef, useState } from 'react'
import './LogSheet.css'
import Icon from './Icon'
import { useDismiss } from './useDismiss'

// The button that opens the filters. The dot shows that something is filtered.
export function FilterButton({ filtered, onClick, name = 'Filter and sort' }) {
  return (
    <button
      type="button"
      className="icon-button filters-icon"
      aria-label={filtered ? `${name} (filtered)` : name}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <Icon name="filter" size={18} />
      {filtered && <span className="filters-dot" />}
    </button>
  )
}

// The panel of dropdowns that slides up from the bottom. Changes apply
// straight away. Each field is { label, value, onChange, choices }. children,
// if given, sits above the dropdowns.
export function FilterSheet({ fields, onClear, onClose, name = 'Filter and sort', children }) {
  const dialog = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="log-sheet"
      aria-label={name}
      onClose={onClose}
      // a tap on the dimmed area closes it
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="log-body">
        <div className="filter-head">
          <h2 className="log-title">{name}</h2>
          <button type="button" className="filters-clear" onClick={onClear}>
            Clear
          </button>
        </div>
        {children}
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

// For wider screens: one Filters button that opens the dropdowns, and the
// sorting on the right. The last field is the sorting.
export function FilterMenu({ fields, onClear }) {
  const sort = fields.at(-1)
  const filters = fields.slice(0, -1)
  const count = filters.filter((f) => f.value).length
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const trigger = useRef(null)
  useDismiss(open, area, () => setOpen(false), trigger)

  return (
    <div className="filter-bar">
      <div className="filter-menu" ref={area}>
        <button
          ref={trigger}
          type="button"
          className={count > 0 ? 'filter-trigger set' : 'filter-trigger'}
          aria-expanded={open}
          // Back closes the panel by pressing this
          data-back={open ? '' : undefined}
          onClick={() => setOpen(!open)}
        >
          <Icon name="filter" size={16} />
          Filters
          {count > 0 && <span className="filter-count">{count}</span>}
        </button>
        {open && (
          <div className="filter-panel" role="group" aria-label="Filters">
            {filters.map((field) => (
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
            {count > 0 && (
              <button type="button" className="filters-clear" onClick={onClear}>
                Clear all
              </button>
            )}
          </div>
        )}
      </div>
      <label className="chip-select chip-sort">
        <span className="sr-only">{sort.label}</span>
        <span className="chip-icon">
          <Icon name="sort" size={16} />
        </span>
        <select value={sort.value} onChange={(e) => sort.onChange(e.target.value)}>
          {sort.choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.short ?? c.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

// What is filtered, each with a button to take it off
export function AppliedFilters({ fields }) {
  const applied = fields.slice(0, -1).filter((f) => f.value)
  if (applied.length === 0) return null

  return (
    <ul className="applied-filters">
      {applied.map((field) => {
        const choice = field.choices.find((c) => String(c.id) === String(field.value))
        const label = choice?.short ?? choice?.label ?? field.value
        return (
          <li key={field.label}>
            <button
              type="button"
              aria-label={`Remove ${field.label} filter: ${label}`}
              onClick={() => field.onChange('')}
            >
              {label}
              <span aria-hidden="true">{'\u00d7'}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

import { useEffect, useRef } from 'react'
import './LogSheet.css'
import Icon from './Icon'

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
// straight away. Each field is { label, value, onChange, choices }.
export function FilterSheet({ fields, onClear, onClose, name = 'Filter and sort' }) {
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

// The dropdowns as a row of chips, for wider screens. The last field is
// the sorting, shown on the right. A chip with a filter set is outlined.
export function FilterChips({ fields }) {
  const sort = fields.at(-1)
  const filters = fields.slice(0, -1)
  const chip = (field, icon) => (
    <label
      key={field.label}
      className={[
        'chip-select',
        icon && 'chip-sort',
        field.value && field !== sort && 'set',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="sr-only">{field.label}</span>
      {icon}
      <select value={field.value} onChange={(e) => field.onChange(e.target.value)}>
        {field.choices.map((c) => (
          <option key={c.id} value={c.id}>
            {/* "Any status" reads "Status" while nothing is picked */}
            {c.id === '' ? field.label : (c.short ?? c.label)}
          </option>
        ))}
      </select>
      {!icon && <Icon name="chevronDown" size={16} />}
    </label>
  )
  return (
    <div className="filter-chips">
      {filters.map((f) => chip(f))}
      <span className="filter-chips-end">
        {chip(sort, <span className="chip-icon"><Icon name="sort" size={16} /></span>)}
      </span>
    </div>
  )
}

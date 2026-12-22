import { useCallback, useRef, useState } from 'react'
import Icon from './Icon'
import { LIST_SORTS } from './listsData'
import { useDismiss } from './useDismiss'

// The sort button and its small menu.
// showLabel puts the current choice next to the icon (Favorites filter row).
// Without it the button is just the icon, with a dot when a sort is on
// (list header, beside Edit and Add).
export default function ListSort({ sort, onChange, showLabel = false }) {
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const trigger = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  // Escape or a tap outside closes the menu
  useDismiss(open, area, close, trigger)

  const current = LIST_SORTS.find((s) => s.id === sort)

  function choose(id) {
    onChange(id)
    close()
    trigger.current.focus()
  }

  return (
    <div className="list-sort" ref={area}>
      <button
        ref={trigger}
        type="button"
        className={showLabel ? 'list-sort-btn has-label' : 'list-sort-btn'}
        aria-label={`Sort: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-back={open || undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="sort" size={18} />
        {showLabel && <span>{current.short}</span>}
        {!showLabel && sort !== 'default' && <span className="filters-dot" />}
      </button>
      {open && (
        <div className="list-sort-menu" role="menu">
          {LIST_SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="menuitemradio"
              aria-checked={s.id === sort}
              onClick={() => choose(s.id)}
            >
              <span>{s.label}</span>
              {s.id === sort && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

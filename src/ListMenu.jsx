import { useCallback, useRef, useState } from 'react'
import Icon from './Icon'
import { LIST_SORTS } from './listsData'
import { useDismiss } from './useDismiss'

// Everything you do now and then to an open list, behind one button.
// actions are { label, icon, onClick, disabled }.
export default function ListMenu({ actions, sort, onSort }) {
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const trigger = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  // Escape or a tap outside closes the menu
  useDismiss(open, area, close, trigger)

  function choose(action) {
    close()
    trigger.current.focus()
    action()
  }

  return (
    <div className="list-sort" ref={area}>
      <button
        ref={trigger}
        type="button"
        className="list-sort-btn"
        aria-label="List options"
        aria-haspopup="menu"
        aria-expanded={open}
        data-back={open || undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div className="list-sort-menu" role="menu">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              disabled={a.disabled}
              onClick={() => choose(a.onClick)}
            >
              <span>{a.label}</span>
              <Icon name={a.icon} size={16} />
            </button>
          ))}
          <p className="list-menu-label">Sort</p>
          {LIST_SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="menuitemradio"
              aria-checked={s.id === sort}
              onClick={() => choose(() => onSort(s.id))}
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

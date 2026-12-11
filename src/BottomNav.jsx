import { useCallback, useRef, useState } from 'react'
import { TABS } from './nav'
import { useDismiss } from './useDismiss'
import Icon from './Icon'

const MAIN = ['home', 'diary', 'library', 'watchlist']

// Phones: four tabs along the bottom, and the rest under More
export default function BottomNav({ tab, onTab }) {
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const more = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, area, close, more)

  const inMore = !MAIN.includes(tab)

  function pick(id) {
    close()
    onTab(id)
  }

  const item = (t, className) => (
    <button
      key={t.id}
      type="button"
      className={tab === t.id ? `${className} active` : className}
      aria-current={tab === t.id ? 'page' : undefined}
      onClick={() => pick(t.id)}
    >
      <Icon name={t.id} size={className === 'bottom-tab' ? 22 : 20} />
      {t.label}
    </button>
  )

  return (
    <>
      {open && <div className="more-shade" aria-hidden="true" />}
      <nav className="bottom-nav" aria-label="Main" ref={area}>
        <div className="bottom-bar">
          {TABS.filter((t) => MAIN.includes(t.id)).map((t) =>
            item(t, 'bottom-tab'),
          )}
          <button
            ref={more}
            type="button"
            className={inMore ? 'bottom-tab active' : 'bottom-tab'}
            aria-expanded={open}
            aria-current={inMore ? 'true' : undefined}
            onClick={() => setOpen(!open)}
          >
            <Icon name="more" size={22} />
            More
          </button>
        </div>
        {/* after the bar, so Tab goes from More into the list. CSS shows it above. */}
        {open && (
          <div className="more-sheet">
            {TABS.filter((t) => !MAIN.includes(t.id)).map((t) =>
              item(t, 'more-item'),
            )}
          </div>
        )}
      </nav>
    </>
  )
}

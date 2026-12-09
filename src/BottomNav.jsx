import { useCallback, useRef, useState } from 'react'
import { TABS } from './nav'
import { useDismiss } from './useDismiss'

const MAIN = ['home', 'diary', 'library', 'watchlist']

const ICONS = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  diary: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="3" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  library: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  watchlist: <path d="M6 4h12v17l-6-4-6 4z" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
}

function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  )
}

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
      {/* only the tabs in the bar have icons, not the More list */}
      {className === 'bottom-tab' && <Icon name={t.id} />}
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
            <Icon name="more" />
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

import { TABS } from './nav'
import AccountMenu from './AccountMenu'

// The tabs here are for wider screens. Phones use BottomNav.
// search is { open, text, onText, onToggle } on the Library and Watchlist, else null
export default function Header({ tab, onTab, email, onAbout, onSignOut, search }) {
  return (
    <header className="header">
      <div className="header-inner">
        <img className="logo" src="/favicon.svg" alt="CinePipe" width="32" height="32" />
        <nav className="nav" aria-label="Main">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'nav-tab active' : 'nav-tab'}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          {search && (
            <button
              type="button"
              className={search.open ? 'header-search on' : 'header-search'}
              aria-label={search.open ? 'Close search' : 'Search'}
              aria-expanded={search.open}
              onClick={search.onToggle}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="6" />
                <path d="M20 20l-4-4" />
              </svg>
            </button>
          )}
          <AccountMenu email={email} onAbout={onAbout} onSignOut={onSignOut} />
        </div>
      </div>
      {search?.open && (
        <div className="search-bar">
          <input
            className="search"
            type="search"
            aria-label="Search by title"
            placeholder="Search by title"
            autoFocus
            value={search.text}
            onChange={(e) => search.onText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && search.onToggle()}
          />
          <button type="button" className="search-cancel" onClick={search.onToggle}>
            Cancel
          </button>
        </div>
      )}
    </header>
  )
}

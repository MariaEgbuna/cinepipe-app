import { TABS } from './nav'
import AccountMenu from './AccountMenu'

// The tabs here are for wider screens. Phones use BottomNav.
// onSearch opens the search page. It is null except on the Library and Watchlist.
export default function Header({ tab, onTab, email, onAbout, onSignOut, onSearch }) {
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
          {onSearch && (
            <button
              type="button"
              className="header-search"
              aria-label="Search"
              onClick={onSearch}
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
    </header>
  )
}

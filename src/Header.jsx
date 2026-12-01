import { TABS } from './nav'
import Brand from './Brand'
import AccountMenu from './AccountMenu'

// The tabs here are for wider screens. Phones use BottomNav.
export default function Header({ tab, onTab, email, onAbout, onSignOut }) {
  return (
    <header className="header">
      <div className="header-inner">
        <p className="brand">
          <Brand />
        </p>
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
        <AccountMenu email={email} onAbout={onAbout} onSignOut={onSignOut} />
      </div>
    </header>
  )
}

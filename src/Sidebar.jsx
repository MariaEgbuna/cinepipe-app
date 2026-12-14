import { TABS } from './nav'
import Icon from './Icon'
import AccountMenu from './AccountMenu'
import TmdbCredit from './TmdbCredit'

// The menu down the left on wider screens. Phones use BottomNav.
export default function Sidebar({ tab, onTab, email, onAbout, onSignOut, onSignIn }) {
  return (
    <aside className="sidebar">
      <div className="side-brand">
        <img src="/favicon.svg" alt="" width="36" height="36" />
        <span>CinePipe</span>
      </div>

      <AccountMenu email={email} onAbout={onAbout} onSignOut={onSignOut} onSignIn={onSignIn} wide />

      <p className="side-label" id="side-main">
        Main
      </p>
      <nav className="side-nav" aria-labelledby="side-main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'side-tab active' : 'side-tab'}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => onTab(t.id)}
          >
            <Icon name={t.id} />
            {t.label}
          </button>
        ))}
      </nav>

      <div className="side-foot">
        <button type="button" className="side-tab" onClick={onAbout}>
          <Icon name="info" />
          About &amp; credits
        </button>
        <TmdbCredit />
      </div>
    </aside>
  )
}

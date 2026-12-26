import { useState } from 'react'
import Icon from './Icon'
import AccountMenu from './AccountMenu'
import { useLifetimeHours } from './useLifetimeHours'

// whether the menu was left closed, kept on this device
const KEY = 'cinepipe-menu-closed'

function wasClosed() {
  try {
    return localStorage.getItem(KEY) === 'yes'
  } catch {
    // storage can be blocked: start open
    return false
  }
}

// The menu down the left on wider screens. Phones use BottomNav.
// It can be closed to a strip of icons, which show their names on hover.
export default function Sidebar({ tabs, tab, onTab, email, onAbout, onSignOut, onSignIn }) {
  const hours = useLifetimeHours(!onSignIn)
  const [closed, setClosed] = useState(wasClosed)
  const toggleName = closed ? 'Expand menu' : 'Collapse menu'

  function toggle() {
    setClosed(!closed)
    try {
      localStorage.setItem(KEY, closed ? 'no' : 'yes')
    } catch {
      // storage can be blocked
    }
  }

  return (
    <aside className={closed ? 'sidebar closed' : 'sidebar'}>
      <div className="side-brand">
        <img src="/favicon.svg" alt="" width="36" height="36" />
        <span className="side-label">CinePipe</span>
      </div>

      <nav className="side-nav" aria-label="Main">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'side-tab active' : 'side-tab'}
            aria-current={tab === t.id ? 'page' : undefined}
            title={closed ? t.label : undefined}
            onClick={() => onTab(t.id)}
          >
            <Icon name={t.id} />
            <span className="side-label">{t.label}</span>
          </button>
        ))}
      </nav>

      <div className="side-foot">
        <button
          type="button"
          className="side-tab side-toggle"
          aria-label={toggleName}
          title={toggleName}
          onClick={toggle}
        >
          <Icon name={closed ? 'chevronRight' : 'chevronLeft'} />
        </button>
        <button
          type="button"
          className="side-tab"
          title={closed ? 'About & credits' : undefined}
          onClick={onAbout}
        >
          <Icon name="info" />
          <span className="side-label">About &amp; credits</span>
        </button>
      </div>

      <AccountMenu
        email={email}
        onAbout={onAbout}
        onSignOut={onSignOut}
        onSignIn={onSignIn}
        hours={hours}
        wide
      />
    </aside>
  )
}

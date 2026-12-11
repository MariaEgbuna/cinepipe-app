import { TABS } from './nav'
import Icon from './Icon'

// Phones: every tab along the bottom
export default function BottomNav({ tab, onTab }) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-bar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'bottom-tab active' : 'bottom-tab'}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => onTab(t.id)}
          >
            <Icon name={t.id} size={22} />
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  )
}

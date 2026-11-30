import { useState } from 'react'
import Now from './screens/Now'
import Diary from './screens/Diary'
import Library from './screens/Library'
import Watchlist from './screens/Watchlist'
import Stats from './screens/Stats'
import Rewatch from './screens/Rewatch'
import './App.css'

const TABS = [
  { id: 'now', label: 'Now' },
  { id: 'diary', label: 'Diary' },
  { id: 'library', label: 'Library' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'rewatch', label: 'Rewatch' },
  { id: 'stats', label: 'Stats' },
]

export default function App({ onSignOut }) {
  const [tab, setTab] = useState('now')

  // Screens stay loaded and are only hidden, so switching tabs is instant
  return (
    <div className="app">
      <header className="header">
        <p className="brand">CinePipe</p>
        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'tab active' : 'tab'}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="page">
        <div hidden={tab !== 'now'}>
          <Now />
        </div>
        <div hidden={tab !== 'diary'}>
          <Diary active={tab === 'diary'} />
        </div>
        <div hidden={tab !== 'library'}>
          <Library />
        </div>
        <div hidden={tab !== 'watchlist'}>
          <Watchlist active={tab === 'watchlist'} />
        </div>
        <div hidden={tab !== 'rewatch'}>
          <Rewatch />
        </div>
        <div hidden={tab !== 'stats'}>
          <Stats active={tab === 'stats'} />
        </div>
      </main>

      <footer className="footer">
        <button type="button" className="close" onClick={onSignOut}>
          Sign out
        </button>
      </footer>
    </div>
  )
}

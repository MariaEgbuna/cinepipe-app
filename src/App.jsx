import { useState } from 'react'
import Now from './screens/Now'
import Library from './screens/Library'
import Rewatch from './screens/Rewatch'
import './App.css'

const TABS = [
  { id: 'now', label: 'Now' },
  { id: 'library', label: 'Library' },
  { id: 'rewatch', label: 'Rewatch' },
]

export default function App() {
  const [tab, setTab] = useState('now')

  // Screens stay loaded and are only hidden, so switching tabs is instant
  return (
    <div className="app">
      <main className="page">
        <header className="header">
          <h1>CinePipe</h1>
        </header>

        <div hidden={tab !== 'now'}>
          <Now />
        </div>
        <div hidden={tab !== 'library'}>
          <Library />
        </div>
        <div hidden={tab !== 'rewatch'}>
          <Rewatch />
        </div>
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
import { useState } from 'react'
import Library from './screens/Library'
import './App.css'

const TABS = [
  { id: 'now', label: 'Now' },
  { id: 'library', label: 'Library' },
  { id: 'rewatch', label: 'Rewatch' },
]

// Stand-in for the screens we have not built yet
function ComingNext({ name }) {
  return <p className="note">{name} is coming next.</p>
}

export default function App() {
  const [tab, setTab] = useState('library')

  // Screens stay loaded and are only hidden, so switching tabs is instant
  return (
    <div className="app">
      <main className="page">
        <header className="header">
          <h1>CinePipe</h1>
        </header>

        <div hidden={tab !== 'now'}>
          <ComingNext name="Now Watching" />
        </div>
        <div hidden={tab !== 'library'}>
          <Library />
        </div>
        <div hidden={tab !== 'rewatch'}>
          <ComingNext name="Rewatch Changes" />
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
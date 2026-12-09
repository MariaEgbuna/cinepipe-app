import { useEffect, useState } from 'react'
import { TABS } from './nav'
import Home from './screens/Home'
import Diary from './screens/Diary'
import Library from './screens/Library'
import Watchlist from './screens/Watchlist'
import Stats from './screens/Stats'
import Rewatch from './screens/Rewatch'
import Header from './Header'
import BottomNav from './BottomNav'
import About from './About'
import TmdbCredit from './TmdbCredit'
import Brand from './Brand'
import Toast from './Toast'
import './App.css'

// we place the scroll ourselves, so going back must not move the list
window.history.scrollRestoration = 'manual'
// after a reload no title page is open, so forget that one was
if (window.history.state?.details) window.history.replaceState(null, '')

// the tab named in the address, like #library, or Home
function tabFromAddress() {
  const id = window.location.hash.slice(1)
  return TABS.some((t) => t.id === id) ? id : 'home'
}

export default function App({ email, onSignOut }) {
  const [tab, setTab] = useState(tabFromAddress)
  const [about, setAbout] = useState(false)
  // the search box in the header: one for the Library, one for the Watchlist
  const [searches, setSearches] = useState({
    library: { open: false, text: '' },
    watchlist: { open: false, text: '' },
  })

  // keep the tab in the address, so a refresh stays on it. Going back from a
  // title page can restore an older address, so write it again then.
  useEffect(() => {
    function remember() {
      window.history.replaceState(window.history.state, '', `#${tab}`)
    }
    remember()
    window.addEventListener('popstate', remember)
    return () => window.removeEventListener('popstate', remember)
  }, [tab])

  // A new tab starts at the top
  function openTab(next) {
    window.dispatchEvent(new Event('close-details'))
    setTab(next)
    window.scrollTo({ top: 0 })
  }

  const searchable = tab in searches
  const search = searchable
    ? {
        ...searches[tab],
        onText: (text) => setSearches({ ...searches, [tab]: { open: true, text } }),
        // opening shows the box. Closing it clears the search.
        onToggle: () =>
          setSearches({
            ...searches,
            [tab]: { open: !searches[tab].open, text: '' },
          }),
      }
    : null

  // Screens stay loaded and are only hidden, so switching tabs is instant
  return (
    <div className="app">
      <Header
        tab={tab}
        onTab={openTab}
        email={email}
        onAbout={() => setAbout(true)}
        onSignOut={onSignOut}
        search={search}
      />

      <main className="page">
        <div hidden={tab !== 'home'}>
          <Home onTab={openTab} />
        </div>
        <div hidden={tab !== 'diary'}>
          <Diary active={tab === 'diary'} />
        </div>
        <div hidden={tab !== 'library'}>
          <Library search={searches.library.text} />
        </div>
        <div hidden={tab !== 'watchlist'}>
          <Watchlist active={tab === 'watchlist'} search={searches.watchlist.text} />
        </div>
        <div hidden={tab !== 'rewatch'}>
          <Rewatch />
        </div>
        <div hidden={tab !== 'stats'}>
          <Stats active={tab === 'stats'} />
        </div>
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <p className="footer-line">
            <strong>
              <Brand />
            </strong>{' '}
            {'\u00b7'} My own movie journal
          </p>
          <TmdbCredit />
        </div>
      </footer>

      <BottomNav tab={tab} onTab={openTab} />
      <Toast />
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}

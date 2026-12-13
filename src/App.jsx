import { useEffect, useState } from 'react'
import { TABS } from './nav'
import Home from './screens/Home'
import Diary from './screens/Diary'
import Library from './screens/Library'
import Stats from './screens/Stats'
import Rewatch from './screens/Rewatch'
import Header from './Header'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
import About from './About'
import Toast from './Toast'
import SearchPage from './SearchPage'
import AddPage from './AddPage'
import './App.css'

// we place the scroll ourselves, so going back must not move the list
window.history.scrollRestoration = 'manual'
// after a reload no title page is open, so forget that one was
const step = window.history.state
if (step?.details || step?.search || step?.add || step?.recap) window.history.replaceState(null, '')

// the tab named in the address, like #library, or Home
function tabFromAddress() {
  const id = window.location.hash.slice(1)
  return TABS.some((t) => t.id === id) ? id : 'home'
}

export default function App({ email, onSignOut }) {
  const [tab, setTab] = useState(tabFromAddress)
  const [about, setAbout] = useState(false)
  const [searching, setSearching] = useState(false)
  const [adding, setAdding] = useState(false)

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

  // the search page is one step in the history, so the back button closes it.
  // "+ Log" opens it too: you log a title from its page.
  function openSearch() {
    window.history.pushState({ search: 1 }, '')
    setSearching(true)
  }

  // the + on the Library: search TMDB and save to the library
  function openAdd() {
    window.history.pushState({ add: 1 }, '')
    setAdding(true)
  }

  const account = { email, onAbout: () => setAbout(true), onSignOut }

  // Screens stay loaded and are only hidden, so switching tabs is instant
  return (
    <div className="app">
      <Sidebar tab={tab} onTab={openTab} {...account} />

      <main className="page">
        <div hidden={tab !== 'home'}>
          <Header {...account} />
          <Home onTab={openTab} />
        </div>
        <div hidden={tab !== 'diary'}>
          <Diary active={tab === 'diary'} onSearch={openSearch} />
        </div>
        <div hidden={tab !== 'library'}>
          <Library onSearch={openSearch} onAdd={openAdd} />
        </div>
        <div hidden={tab !== 'rewatch'}>
          <Rewatch />
        </div>
        <div hidden={tab !== 'stats'}>
          <Stats active={tab === 'stats'} />
        </div>
      </main>

      <BottomNav tab={tab} onTab={openTab} />
      <Toast />
      {searching && <SearchPage onClose={() => setSearching(false)} />}
      {adding && <AddPage onClose={() => setAdding(false)} />}
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}
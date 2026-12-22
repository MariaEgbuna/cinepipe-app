import { useEffect, useRef, useState } from 'react'
import { TABS } from './nav'
import Home from './screens/Home'
import Diary from './screens/Diary'
import Library from './screens/Library'
import Stats from './screens/Stats'
import Header from './Header'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
import About from './About'
import Toast from './Toast'
import SearchPage from './SearchPage'
import AddPage from './AddPage'
import { leavePopups } from './backClosesPopups'
import './App.css'

// we place the scroll ourselves, so going back must not move the list
window.history.scrollRestoration = 'manual'
// the tab named in the address, like #library, or Home
function tabFromAddress() {
  const id = window.location.hash.slice(1)
  return TABS.some((t) => t.id === id) ? id : 'home'
}

// The history is kept short, so Back goes: any tab, then Home, then out.
// Home is the bottom step. One more step above it holds whichever other
// tab is open. Each of these steps remembers its tab in history.state.
function prepareHistory() {
  const step = window.history.state
  // after a reload no pop-up, title, search or add page is open, so step off
  const page = step?.details || step?.search || step?.add || step?.recap
  const leftover = (step?.popup ?? 0) + (page ? 1 : 0)
  if (leftover > 0) {
    window.history.go(-leftover)
    return
  }
  if (step?.tab) return // a reload: the steps are already there
  const first = tabFromAddress()
  window.history.replaceState({ tab: 'home' }, '', '#home')
  // opened straight on another tab: put Home underneath it
  if (first !== 'home') window.history.pushState({ tab: first }, '', `#${first}`)
}
prepareHistory()

// onSignIn is only passed in for visitors
export default function App({ email, onSignOut, onSignIn }) {
  const [tab, setTab] = useState(tabFromAddress)
  const [about, setAbout] = useState(false)
  const [searching, setSearching] = useState(false)
  // false, or what the Add page starts with: {} or { query, type }
  const [adding, setAdding] = useState(false)

  // the tab on screen, for the Back listener below
  const shown = useRef(tab)
  // true while waiting for the browser to finish going back
  const waiting = useRef(false)

  // A new tab starts at the top
  function showTab(next) {
    if (next === shown.current) return
    shown.current = next
    // Back can change tab with a pop-up still open. Hidden with its tab, it
    // would go on blocking every click, so close it.
    document.querySelectorAll('dialog:modal').forEach((d) => d.close())
    setTab(next)
    window.scrollTo({ top: 0 })
  }

  // Back or forward landed on a tab step, so show that tab. Title, search
  // and add steps carry no tab, so closing them leaves the tab alone.
  useEffect(() => {
    function onPop() {
      const landed = window.history.state?.tab
      if (landed) showTab(landed)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // going back takes a moment. Run "then" once it has happened.
  function goBack(back, then) {
    waiting.current = true
    window.addEventListener(
      'popstate',
      () => {
        waiting.current = false
        then?.()
      },
      { once: true },
    )
    back()
  }

  // update the history to match the tab that was tapped
  function moveTo(next) {
    const current = window.history.state?.tab
    showTab(next)
    if (next === current) return
    if (next === 'home') {
      // remove the extra step instead of adding a second Home
      goBack(() => window.history.back())
    } else if (current === 'home') {
      window.history.pushState({ tab: next }, '', `#${next}`)
    } else {
      window.history.replaceState({ tab: next }, '', `#${next}`)
    }
  }

  function openTab(next) {
    if (waiting.current) return // ignore a second quick tap
    const step = window.history.state
    if (step?.details || step?.search || step?.add) {
      // Either a title page is open (phones), or Forward landed on a step
      // whose page is closed. Step off it first, then try again.
      const titleOpen = step.details && document.querySelector('.title-page')
      goBack(
        titleOpen
          ? () => window.dispatchEvent(new Event('close-details'))
          : () => window.history.back(),
        () => openTab(next),
      )
      return
    }
    // something open on this tab: its step comes off before the tab changes
    if (step?.popup && next !== shown.current) {
      leavePopups(() => openTab(next))
      return
    }
    window.dispatchEvent(new Event('close-details'))
    moveTo(next)
  }

  // the search page is one step in the history, so the back button closes it.
  // "+ Log" opens it too: you log a title from its page.
  function openSearch() {
    window.history.pushState({ ...window.history.state, search: 1 }, '')
    setSearching(true)
  }

  // the + on the Library, or a search that did not find it: search TMDB and
  // save to the library. The step keeps what is under it, so Back returns to
  // the search page when it was opened from there.
  function openAdd(start = {}) {
    window.history.pushState({ ...window.history.state, add: 1 }, '')
    setAdding(start)
  }

  const account = { email, onAbout: () => setAbout(true), onSignOut, onSignIn }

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
          <Library onSearch={openSearch} onAdd={() => openAdd()} />
        </div>
        <div hidden={tab !== 'stats'}>
          <Stats active={tab === 'stats'} />
        </div>
      </main>

      <BottomNav tab={tab} onTab={openTab} />
      <Toast />
      {searching && <SearchPage onClose={() => setSearching(false)} onAdd={openAdd} />}
      {adding && <AddPage {...adding} onClose={() => setAdding(false)} />}
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}
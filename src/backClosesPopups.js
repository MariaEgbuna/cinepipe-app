// Makes Back close whatever is open on top. Every open pop-up gets its own
// step in the browser history, so Back removes that step instead of leaving
// the screen. It watches the page for two things:
//   a modal <dialog>, which needs no code of its own
//   anything else that is open: put data-back on the button (or shade) that
//   closes it, and Back clicks it

// Ones on a hidden tab do not count. Their step returns with the tab.
const popups = () =>
  [...document.querySelectorAll('dialog:modal, [data-back]')].filter(
    (el) => el.matches('dialog') || el.getClientRects().length > 0,
  )
const close = (el) => (el.matches('dialog') ? el.close() : el.click())
const steps = () => window.history.state?.popup ?? 0

// true while the browser is still going back. After a reload with a pop-up
// open, App.jsx does that going back.
let waiting = steps() > 0
// what to do once the steps are gone, see leavePopups
let leaving = null

// Make the history match the pop-ups on screen
function sync() {
  if (waiting) return
  const want = popups().length
  const have = steps()
  if (want > have) {
    // copy the step underneath, so the screens still know where they are
    for (let n = have + 1; n <= want; n++) {
      window.history.pushState({ ...window.history.state, popup: n }, '')
    }
  } else if (want < have) {
    // closed by its own button, Escape or a tap outside
    waiting = true
    window.history.go(want - have)
  }
}

window.addEventListener('popstate', () => {
  if (waiting) {
    waiting = false
    const then = leaving
    leaving = null
    // not synced first: what was open is still on screen until "then" runs
    // on a timeout, so App's own listener hears this step first
    if (then) setTimeout(then)
    else sync()
    return
  }
  const open = popups()
  const have = steps()
  if (open.length > have) {
    // Back: close the ones on top
    open.slice(have).forEach(close)
  } else if (open.length < have) {
    // Forward onto a pop-up that is closed: step off it
    waiting = true
    window.history.go(open.length - have)
  }
})

new MutationObserver(sync).observe(document.documentElement, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ['open', 'data-back', 'hidden'],
})

// Before changing tab: take the pop-up steps off without closing anything,
// then run "then"
export function leavePopups(then) {
  leaving = then
  if (waiting) return // already on its way back
  waiting = true
  window.history.go(-steps())
}

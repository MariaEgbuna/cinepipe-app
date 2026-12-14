// Makes Back close a pop-up. Every open pop-up (a modal <dialog>) gets its own
// step in the browser history, so Back removes that step instead of leaving
// the screen. It watches the page, so the dialogs need no code of their own.

const popups = () => [...document.querySelectorAll('dialog:modal')]
const steps = () => window.history.state?.popup ?? 0

// true while the browser is still going back. After a reload with a pop-up
// open, App.jsx does that going back.
let waiting = steps() > 0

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
    sync()
    return
  }
  const open = popups()
  const have = steps()
  if (open.length > have) {
    // Back: close the ones on top
    open.slice(have).forEach((d) => d.close())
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
  attributeFilter: ['open'],
})

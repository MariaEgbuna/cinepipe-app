// The saved choice is 'system', 'light' or 'dark'.
// index.html reads the same key before the app loads.
const KEY = 'cinepipe-theme'
const CHOICES = ['system', 'light', 'dark']

// The colour of the phone's top bar in each theme
const BAR_COLOURS = { dark: '#0e0e10', light: '#f6f6f7' }

// true when the phone or computer itself is set to light
const deviceLight = window.matchMedia('(prefers-color-scheme: light)')

function readChoice() {
  try {
    const saved = localStorage.getItem(KEY)
    if (CHOICES.includes(saved)) return saved
  } catch {
    // storage can be blocked: use the default
  }
  return 'dark'
}

// kept here too, so the switch still works if storage is blocked
let choice = readChoice()

export function savedChoice() {
  return choice
}

// What the page is showing now: always 'light' or 'dark'
export function currentTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

// Colours the page to match the choice
function paint() {
  const system = deviceLight.matches ? 'light' : 'dark'
  const theme = choice === 'system' ? system : choice
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]').content = BAR_COLOURS[theme]
}

// Switches the page straight away, then remembers the choice
export function applyTheme(next) {
  choice = next
  paint()
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // the theme still changes until a refresh
  }
}

// On "System", follow the device if it changes while the app is open
deviceLight.addEventListener('change', paint)
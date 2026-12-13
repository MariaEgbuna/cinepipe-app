// What the search page remembers, kept in this browser only

const SEARCHES = 'cinepipe-recent-searches'
const OPENED = 'cinepipe-recent-opened'

function read(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function write(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // storage can be blocked. Nothing is remembered then.
  }
  return list
}

export const getSearches = () => read(SEARCHES)

// the newest first, no repeats, at most 5
export function addSearch(text) {
  const rest = read(SEARCHES).filter((s) => s.toLowerCase() !== text.toLowerCase())
  return write(SEARCHES, [text, ...rest].slice(0, 5))
}

export const removeSearch = (text) =>
  write(SEARCHES, read(SEARCHES).filter((s) => s !== text))

export const clearSearches = () => write(SEARCHES, [])

export const getOpened = () => read(OPENED)

// a removed title must not stay under "Recently opened"
export function forgetOpened(type, code) {
  write(OPENED, read(OPENED).filter((t) => !(t.type === type && t.code === code)))
}

// a title page was opened. title is { type, code, title, poster_path }.
// The newest first, no repeats, at most 4.
export function rememberOpened(title) {
  const rest = read(OPENED).filter(
    (t) => !(t.type === title.type && t.code === title.code),
  )
  write(OPENED, [title, ...rest].slice(0, 4))
}

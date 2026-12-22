export const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'diary', label: 'Diary' },
  { id: 'library', label: 'Library' },
  { id: 'stats', label: 'Stats' },
]

// Visitors only get the Library and the Rankings. Rankings lives in Stats, so
// it keeps that id and icon.
export const GUEST_TABS = [
  { id: 'library', label: 'Library' },
  { id: 'stats', label: 'Rankings' },
]

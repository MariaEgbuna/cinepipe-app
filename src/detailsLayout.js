// Where the details of a title open, which depends on the screen width:
// a full page on phones, a side panel on wide screens (Library only),
// and a pop-up window in between.

export const PHONE = '(max-width: 760px)'

// Wide enough for the Library's side panel
export const PANEL = '(min-width: 1180px)'

// True when the details open as a pop-up window. panel says whether the
// screen offers the side panel (the Library does, the Watchlist does not).
export function opensAsDialog(panel = false) {
  if (window.matchMedia(PHONE).matches) return false
  return !(panel && window.matchMedia(PANEL).matches)
}

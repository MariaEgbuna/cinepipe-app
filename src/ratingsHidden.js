import { useSyncExternalStore } from 'react'

// "Hide ratings" on title pages, for clean screenshots. Remembered on this
// device until it is turned off.
const KEY = 'cinepipe-hide-ratings'
const listeners = new Set()

function read() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let hidden = read()

export function toggleRatings() {
  hidden = !hidden
  try {
    localStorage.setItem(KEY, hidden ? '1' : '0')
  } catch {
    // storage is blocked, so it only lasts until the app closes
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useRatingsHidden = () => useSyncExternalStore(subscribe, () => hidden)

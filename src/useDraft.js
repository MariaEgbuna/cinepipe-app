import { useState } from 'react'

// What you type in a review or drop note is kept on this device until it is
// saved, so closing the sheet or reloading the page does not lose it.
const PREFIX = 'cinepipe-draft:'

function read(key) {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

function write(key, text) {
  try {
    if (text === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, text)
  } catch {
    // storage can be blocked: the text then lasts as long as the sheet
  }
}

// Removes every draft whose key starts with this
function forget(start) {
  try {
    Object.keys(localStorage)
      .filter((name) => name.startsWith(PREFIX + start))
      .forEach((name) => localStorage.removeItem(name))
  } catch {
    // nothing was stored
  }
}

// key says which form this is. saved is the text already in the database,
// or '' for a new watch.
export function useDraft(key, saved = '') {
  const [typed, setTyped] = useState({})
  const stored = read(key)
  const value = typed[key] ?? stored ?? saved

  function change(text) {
    setTyped((now) => ({ ...now, [key]: text }))
    // nothing worth keeping if it matches what is saved
    write(key, text === saved ? null : text)
  }

  // Wraps a save, so the drafts go once it has worked
  const forgetAfter = (start, action) => async () => {
    const result = await action()
    if (!result.error) forget(start)
    return result
  }

  return {
    key,
    value,
    change,
    stored: stored !== null,
    changed: value !== saved,
    clear: () => change(saved),
    forgetAfter,
  }
}

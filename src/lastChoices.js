// The device and watch type you chose last, kept on this device, so a new log
// starts from them
const KEY = 'cinepipe-last-choices'

export function lastChoices() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    // blocked or unreadable: use the usual ones
  }
  return { device: saved.device || 'Phone', watchType: saved.watchType || 'Casual' }
}

// Wraps a save, so the choices are kept once it has worked
export const remembering = (choices, action) => async () => {
  const result = await action()
  if (!result.error) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...lastChoices(), ...choices }))
    } catch {
      // storage can be blocked
    }
  }
  return result
}

import { useRef, useState } from 'react'
import { showToast } from './logWatch'

// What both logging sheets need to save something and then close
export function useSheet() {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const close = () => dialog.current.close()

  // Runs a save. An error stays on the sheet; success shows a message and closes.
  async function run(action, done) {
    setBusy(true)
    setError(null)
    const { error: failed } = await action()
    setBusy(false)
    if (failed) {
      setError(failed)
      return
    }
    showToast(done)
    close()
  }

  return { dialog, close, busy, error, setError, run }
}

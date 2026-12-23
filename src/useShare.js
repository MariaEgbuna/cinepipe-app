// What every share button does: it is busy while the picture is made, then
// says whether it was saved or what went wrong.
import { useState } from 'react'
import { shareFailure } from './shareImage'

const SAVED = 'Picture saved to your downloads.'

export function useShare() {
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')

  // make draws the pictures and resolves to 'shared', 'cancelled' or 'saved'.
  // saved is what to say after a download ('' says nothing), and explain turns
  // an error into a message.
  async function share(make, { saved = SAVED, explain = shareFailure } = {}) {
    setSharing(true)
    setNote('')
    try {
      if ((await make()) === 'saved') setNote(saved)
    } catch (error) {
      setNote(explain(error))
    }
    setSharing(false)
  }

  return { sharing, note, setNote, share }
}

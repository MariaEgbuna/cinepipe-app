import { useState } from 'react'
import { latestReview, shareTitle } from './shareTitle'
import Icon from './Icon'
import './TitleShare.css'

// The Share button on a title. The review stays out of the picture unless
// the box is ticked, and the box only shows when there is a review.
export default function TitleShare({ item, rows, isMovie }) {
  const [withReview, setWithReview] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState(null)

  async function share() {
    setSharing(true)
    setNote(null)
    try {
      if ((await shareTitle({ item, rows, isMovie, withReview })) === 'saved') {
        setNote({ text: 'Picture saved to your downloads.' })
      }
    } catch {
      setNote({ text: 'Could not make the picture. Please try again.', error: true })
    }
    setSharing(false)
  }

  return (
    <div className="td-share">
      <button type="button" className="review-share" disabled={sharing} onClick={share}>
        <Icon name="share" size={16} />
        Share image
      </button>
      {latestReview(rows, isMovie) && (
        <label>
          <input
            type="checkbox"
            checked={withReview}
            onChange={(e) => setWithReview(e.target.checked)}
          />
          Include my review
        </label>
      )}
      {note && (
        <p className={note.error ? 'note note-error' : 'note'} role="status">
          {note.text}
        </p>
      )}
    </div>
  )
}

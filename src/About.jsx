import { useEffect, useRef } from 'react'
import Brand from './Brand'
import TmdbCredit from './TmdbCredit'

export default function About({ onClose }) {
  const dialog = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="details about"
      aria-labelledby="about-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="details-body">
        <button
          type="button"
          className="close"
          onClick={() => dialog.current.close()}
        >
          Close
        </button>
        <h2 id="about-title" className="details-title">
          About &amp; credits
        </h2>
        <p>
          <strong className="about-brand">
            <Brand />
          </strong>{' '}
          is my own movie and series journal.
        </p>
        <h3 className="section-title">Credits</h3>
        <TmdbCredit />
      </div>
    </dialog>
  )
}

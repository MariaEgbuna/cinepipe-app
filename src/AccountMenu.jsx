import { useCallback, useRef, useState } from 'react'
import { useDismiss } from './useDismiss'

// The round button in the header, with About & credits and Sign out
export default function AccountMenu({ email, onAbout, onSignOut }) {
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const trigger = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, area, close, trigger)

  function choose(action) {
    close()
    // so focus has somewhere to return to
    trigger.current.focus()
    action()
  }

  return (
    <div className="account" ref={area}>
      <button
        ref={trigger}
        type="button"
        className="account-button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">{email?.[0]?.toUpperCase() ?? '?'}</span>
      </button>
      {open && (
        <div className="account-menu">
          <button type="button" onClick={() => choose(onAbout)}>
            About &amp; credits
          </button>
          <button type="button" onClick={() => choose(onSignOut)}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

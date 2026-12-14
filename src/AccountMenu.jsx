import { useCallback, useRef, useState } from 'react'
import { useDismiss } from './useDismiss'
import ThemeSwitch from './ThemeSwitch'

// Your initial in a circle, with the theme switch, About & credits (phones only)
// and Sign out
// behind it. Visitors see G for guest, and Sign in instead.
// wide is the sidebar version, a row that reads "Your profile".
export default function AccountMenu({ email, onAbout, onSignOut, onSignIn, wide = false }) {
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

  const initial = email?.[0]?.toUpperCase() ?? 'G'

  return (
    <div className={wide ? 'account account-wide' : 'account'} ref={area}>
      <button
        ref={trigger}
        type="button"
        className="account-button"
        aria-label={wide ? undefined : 'Account menu'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {initial}
        </span>
        {wide && <span>{onSignIn ? 'Guest' : 'Your profile'}</span>}
      </button>
      {open && (
        <div className="account-menu">
          {email && <p className="account-email">{email}</p>}
          <ThemeSwitch />
          {/* wide screens already have this at the bottom of the sidebar */}
          {!wide && (
            <button type="button" onClick={() => choose(onAbout)}>
              About &amp; credits
            </button>
          )}
          <button type="button" onClick={() => choose(onSignIn ?? onSignOut)}>
            {onSignIn ? 'Sign in' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  )
}
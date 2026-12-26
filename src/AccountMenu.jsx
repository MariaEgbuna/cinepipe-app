import { useCallback, useRef, useState } from 'react'
import { useDismiss } from './useDismiss'
import ThemeSwitch from './ThemeSwitch'

// My photo in a circle (public/profile.jpg), or my initial if there is no photo,
// with the theme switch, About & credits (phones only) and Sign out
// behind it. Visitors see G for guest, and Sign in instead.
// wide is the sidebar version, a row with my name and the hours I have
// watched (hours is null until it loads). Visitors see Guest.
export default function AccountMenu({
  email,
  onAbout,
  onSignOut,
  onSignIn,
  hours = null,
  wide = false,
}) {
  const [open, setOpen] = useState(false)
  // goes false if public/profile.jpg is missing, so the initial shows instead
  const [photoOk, setPhotoOk] = useState(true)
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
        title={wide ? (onSignIn ? 'Guest' : 'Maria') : undefined}
        data-back={open || undefined}
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {/* the photo is mine, so visitors only ever see the G */}
          {!onSignIn && photoOk ? (
            <img
              src={`${import.meta.env.BASE_URL}profile.jpg`}
              alt=""
              onError={() => setPhotoOk(false)}
            />
          ) : (
            initial
          )}
        </span>
        {wide && (
          <span className="account-name">
            {onSignIn ? 'Guest' : 'Maria'}
            {!onSignIn && hours !== null && (
              <small>{hours.toLocaleString('en-GB')} hours watched</small>
            )}
          </span>
        )}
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
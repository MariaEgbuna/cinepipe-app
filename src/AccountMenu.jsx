import { useCallback, useRef, useState } from 'react'
import { useDismiss } from './useDismiss'
import { useLifetimeHours } from './useLifetimeHours'
import ThemeSwitch from './ThemeSwitch'
import { checkSeasons } from './checkSeasons'
import { downloadDiary } from './downloadDiary'

// My photo in a circle (public/profile.jpg), or my initial if there is no photo,
// with the theme switch, About & credits (phones only) and Sign out
// behind it. Visitors see G for guest, and Sign in instead.
// wide is the sidebar version, a row with my name and the hours I have
// watched (hours is null until it loads). Visitors see Guest. On phones the
// button is only the photo, so my name and hours head the menu instead.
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
  const mine = !wide && !onSignIn
  const myHours = useLifetimeHours(mine)

  // the photo is mine, so visitors only ever see the G
  const avatar = (
    <span className="avatar" aria-hidden="true">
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
  )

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
        {avatar}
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
          {mine ? (
            <div className="account-who">
              {avatar}
              <span className="account-name">
                Maria
                {myHours !== null && <small>{myHours.toLocaleString('en-GB')} hours watched</small>}
              </span>
            </div>
          ) : (
            email && <p className="account-email">{email}</p>
          )}
          <ThemeSwitch />
          {!onSignIn && (
            <button type="button" onClick={() => choose(checkSeasons)}>
              Check for new seasons
            </button>
          )}
          {!onSignIn && (
            <button type="button" onClick={() => choose(downloadDiary)}>
              Download my diary
            </button>
          )}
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
import { useEffect, useRef, useState } from 'react'
import { refreshTitle, removeTitle } from './addTitle'
import Icon from './Icon'
import { libraryChanged, showToast } from './logWatch'
import { toggleRatings, useRatingsHidden } from './ratingsHidden'
import { forgetOpened } from './recent'
import './TitleManage.css'

// Refresh (from TMDB) and Remove (from the library) for a title page.
// They sit behind a "..." button in the top corner, so it comes back in two
// parts: the menu (the button and its list) and the panels (the Remove question
// and the Refresh result), which show under the top bar.
// watches is how many are logged. onRemoved closes the page.
// Both parts are null until there is a title to manage.
export default function useTitleManage({ type, code, item, watches, onRemoved }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(null) // 'refresh' or 'remove'
  const [asking, setAsking] = useState(false)
  const [result, setResult] = useState(null) // { changes } or { error }
  const alive = useRef(true)
  const wrap = useRef(null)
  const isMovie = type === 'movie'
  const ratingsHidden = useRatingsHidden()

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // an outside tap or Escape closes the menu. Escape closes only the menu,
  // not the page behind it
  useEffect(() => {
    if (!open) return
    function onPointer(e) {
      if (!wrap.current?.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  if (!item) return { menu: null, panels: null }

  // Watched before you started logging? A series with no watches counts
  // those seasons in progress, like "2 / 4"
  const preLogged = isMovie ? item.seen_before_logging : parseInt(item.progress, 10) > 0

  async function refresh() {
    setOpen(false)
    setBusy('refresh')
    setAsking(false)
    setResult(null)
    const { data, error } = await refreshTitle(type, item.tmdb_id)
    if (!error && data.changes.length > 0) libraryChanged()
    if (!alive.current) return
    setBusy(null)
    setResult(error ? { error } : { changes: data.changes })
  }

  async function remove() {
    setBusy('remove')
    setResult(null)
    const { error } = await removeTitle(type, code)
    if (error) {
      if (!alive.current) return
      setBusy(null)
      setAsking(false)
      setResult({ error })
      return
    }
    forgetOpened(type, code)
    showToast(`${item.title} was removed.`)
    // if you have left the page already, there is nothing to close
    if (alive.current) onRemoved()
    libraryChanged()
  }

  const menu = (
    <div className="td-menu" ref={wrap}>
      <button
        type="button"
        className="td-menu-button"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={!!busy}
        disabled={!!busy}
        onClick={() => setOpen(!open)}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </button>
      {open && (
        <div className="td-menu-list" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              toggleRatings()
            }}
          >
            <Icon name={ratingsHidden ? 'eye' : 'eyeOff'} size={18} />
            {ratingsHidden ? 'Show ratings' : 'Hide ratings'}
          </button>
          <button type="button" role="menuitem" onClick={refresh}>
            <Icon name="redo" size={18} />
            Refresh from TMDB
          </button>
          <button
            type="button"
            role="menuitem"
            className="td-menu-remove"
            onClick={() => {
              setOpen(false)
              setResult(null)
              setAsking(true)
            }}
          >
            <Icon name="trash" size={18} />
            Remove from library
          </button>
        </div>
      )}
    </div>
  )

  const panels = (
    <div className="td-panels">
      {busy === 'refresh' && (
        <p className="note" role="status">
          Refreshing from TMDB...
        </p>
      )}

      {asking && (
        <div className="td-confirm">
          {watches > 0 ? (
            <p>
              You have {watches === 1 ? 'a logged watch' : `${watches} logged watches`} of this.
              Delete {watches === 1 ? 'it' : 'them'} first (the three dots beside each watch), then
              remove it.
            </p>
          ) : (
            <>
              <p>
                Remove <strong>{item.title}</strong> from your library?
              </p>
              {preLogged && <p>You marked it as watched before you started logging.</p>}
            </>
          )}
          <div className="td-manage-row">
            {watches === 0 && (
              <button type="button" className="log-btn log-btn-danger" disabled={!!busy} onClick={remove}>
                {busy === 'remove' ? 'Removing...' : 'Remove'}
              </button>
            )}
            <button
              type="button"
              className="log-btn log-btn-quiet"
              disabled={!!busy}
              onClick={() => setAsking(false)}
            >
              {watches > 0 ? 'OK' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      <div role="status">
        {result?.error && <p className="note note-error">{result.error}</p>}
        {result?.changes?.length === 0 && <p className="note">Already up to date.</p>}
        {result?.changes?.length > 0 && (
          <ul className="td-changes">
            {result.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )

  return { menu, panels }
}

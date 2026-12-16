import { useEffect, useRef, useState } from 'react'
import { refreshTitle, removeTitle } from './addTitle'
import { libraryChanged, showToast } from './logWatch'
import { forgetOpened } from './recent'
import './TitleManage.css'

// The bottom of a title page: Refresh (from TMDB) and Remove (from the library).
// The labels are short so both stay on one line, and the full names are read
// out by screen readers.
// watches is how many are logged. onRemoved closes the page.
export default function TitleManage({ type, code, item, watches, onRemoved }) {
  const [busy, setBusy] = useState(null) // 'refresh' or 'remove'
  const [asking, setAsking] = useState(false)
  const [result, setResult] = useState(null) // { changes } or { error }
  const alive = useRef(true)
  const isMovie = type === 'movie'

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Watched before you started logging? A series with no watches counts
  // those seasons in progress, like "2 / 4"
  const preLogged = isMovie ? item.seen_before_logging : parseInt(item.progress, 10) > 0

  async function refresh() {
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

  return (
    <section className="td-manage" aria-label="Manage">
      <div className="td-manage-row">
        <button
          type="button"
          className="log-btn log-btn-quiet"
          aria-label={busy === 'refresh' ? 'Refreshing from TMDB' : 'Refresh from TMDB'}
          title="Refresh from TMDB"
          disabled={!!busy}
          onClick={refresh}
        >
          {busy === 'refresh' ? 'Refreshing...' : 'Refresh'}
        </button>
        <button
          type="button"
          className="log-delete"
          aria-label="Remove from library"
          title="Remove from library"
          aria-expanded={asking}
          disabled={!!busy}
          onClick={() => {
            setResult(null)
            setAsking(true)
          }}
        >
          Remove
        </button>
      </div>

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
    </section>
  )
}

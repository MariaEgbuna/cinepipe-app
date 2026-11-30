import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatRuntime, formatRating, formatChange, changeClass, statusClass } from './format'
import Poster from './Poster'

// The details window. It looks the title up by its code,
// so it works the same from Now, Library and Rewatch.
// Give it key={code} so each title starts fresh.
export default function TitleDetails({ type, code, onClose }) {
  const dialog = useRef(null)
  const [result, setResult] = useState({ loading: true })
  const isMovie = type === 'movie'

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      const column = isMovie ? 'movie_code' : 'series_code'
      const [info, history] = await Promise.all([
        supabase
          .from(isMovie ? 'library_movies' : 'library_series')
          .select('*')
          .eq(column, code)
          .single(),
        supabase
          .from(isMovie ? 'rewatch_movies' : 'rewatch_seasons')
          .select('*')
          .eq(column, code),
      ])
      if (cancelled) return
      const rows = [...(history.data ?? [])].sort((a, b) =>
        isMovie
          ? a.rewatch_no - b.rewatch_no
          : a.season_no - b.season_no ||
            String(a.rewatch).localeCompare(String(b.rewatch), undefined, { numeric: true }),
      )
      setResult({
        item: info.data,
        rows,
        error: info.error?.message,
        historyError: history.error?.message,
      })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [code, isMovie])

  const { loading, item, rows, error, historyError } = result

  const facts = item
    ? (isMovie
        ? [
            ['Year', item.year_released],
            ['Country', item.country],
            ['Runtime', formatRuntime(item.runtime_mins)],
            ['Director', item.director],
            ['Genres', item.genres?.join(', ')],
            ['Seen before logging', item.seen_before_logging ? 'Yes' : null],
          ]
        : [
            ['Year', item.year_released],
            ['Country', item.country],
            ['Platform', item.platform],
            ['Genres', item.genres?.join(', ')],
            ['Seasons watched', item.progress],
            ['Total seasons', item.total_seasons],
            ['Show status', item.show_status],
          ]
      ).filter(([, value]) => value !== null && value !== undefined && value !== '')
    : []

  return (
    <dialog
      ref={dialog}
      className="details"
      aria-label={item ? item.title : 'Title details'}
      onClose={onClose}
      // a click on the dimmed area outside the window closes it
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

        {loading && <p className="note">Loading...</p>}
        {error && <p className="note note-error">{error}</p>}

        {item && (
          <>
            <div className="details-main">
              <Poster path={item.poster_path} title={item.title} className="details-poster" />
              <div>
                <h2 className="details-title">{item.title}</h2>
                <span className={statusClass(item.watch_status)}>
                  {item.watch_status}
                </span>
                <dl className="facts">
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {historyError && <p className="note note-error">{historyError}</p>}

            {rows.length > 0 && (
              <section>
                <h3 className="section-title">Rewatch ratings</h3>
                <ul className="history">
                  {rows.map((r, i) => (
                    <li key={i}>
                      <span>
                        {isMovie
                          ? `Rewatch ${r.rewatch_no}`
                          : `Season ${r.season_no} · ${r.rewatch}`}
                      </span>
                      <span>
                        {formatRating(r.old_rating)} {'→'}{' '}
                        <strong>{formatRating(r.new_rating)}</strong>{' '}
                        {r.change !== null && (
                          <span className={changeClass(r.change)}>
                            {formatChange(r.change)}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

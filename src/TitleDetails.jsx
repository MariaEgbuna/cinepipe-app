import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatRuntime, formatDate, formatRating, statusClass } from './format'
import Poster from './Poster'

// "6 Nov 2026" for one day, "6 Nov 2026 to 9 Nov 2026" for longer
function watchDates({ start_date, end_date }) {
  if (!end_date || end_date === start_date) return formatDate(start_date)
  return `${formatDate(start_date)} to ${formatDate(end_date)}`
}

// One logged watch with its rating and review
function Watch({ watch }) {
  const isSeason = watch.season_no !== null
  const heading = [
    isSeason ? `Season ${watch.season_no}` : null,
    watchDates(watch),
  ]
    .filter(Boolean)
    .join(' \u00b7 ')

  const info = [
    watch.watch_status,
    watch.is_rewatch ? 'Rewatch' : null,
    isSeason && watch.watch_status !== 'Finished'
      ? `${watch.episodes_watched} of ${watch.total_episodes} episodes`
      : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')

  return (
    <li>
      <div className="watch-top">
        <div>
          <p className="watch-heading">{heading}</p>
          <p className="detail">{info}</p>
        </div>
        {watch.rating !== null && (
          <p className="watch-rating">
            <strong>{formatRating(watch.rating)}</strong>
            {watch.score_verdict && <span>{watch.score_verdict}</span>}
          </p>
        )}
      </div>
      {watch.review && <p className="review">{watch.review}</p>}
    </li>
  )
}

// The details window. It looks the title up by its code,
// so it works the same from Home, Library and Rewatch.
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
          .from('watch_history')
          .select('*')
          .eq('media_type', type)
          .eq('code', code),
      ])
      if (cancelled) return
      // newest first
      const rows = [...(history.data ?? [])].sort(
        (a, b) =>
          String(b.start_date).localeCompare(String(a.start_date)) ||
          b.log_id - a.log_id,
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
  }, [type, code, isMovie])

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

            <section>
              <h3 className="section-title">My watches</h3>
              {historyError ? (
                <p className="note note-error">
                  Could not load your watches: {historyError}
                </p>
              ) : rows.length === 0 ? (
                <p className="note">No watches logged yet.</p>
              ) : (
                <ul className="history">
                  {rows.map((r) => (
                    <Watch key={r.log_id} watch={r} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </dialog>
  )
}

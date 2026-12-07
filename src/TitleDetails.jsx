import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatRuntime, formatDateRange, formatRating, statusClass, statusLabel } from './format'
import Poster from './Poster'
import CloseButton from './CloseButton'
import LogSheet from './LogSheet'
import SeriesSheet from './SeriesSheet'
import { useWatchChanges } from './logWatch'

// "6 Nov 2026" for one day, "6 Nov - 4 Dec 2026" for longer
function watchDates({ start_date, end_date }) {
  return formatDateRange(start_date, end_date)
}

// One logged watch with its rating and review. The three dots open the edit sheet.
function Watch({ watch, onEdit }) {
  const isSeason = watch.season_no !== null
  const heading = [
    isSeason ? `S${String(watch.season_no).padStart(2, '0')}` : null,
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
        {onEdit && (
          <button
            type="button"
            className="watch-edit"
            aria-label="Edit or delete this watch"
            aria-haspopup="dialog"
            onClick={onEdit}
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
        )}
      </div>
      {watch.review && <p className="review">{watch.review}</p>}
    </li>
  )
}

// The synopsis shows three lines first. "Read more" appears only when the
// text is longer than that, and it re-checks when the window changes size.
function Synopsis({ text }) {
  const paragraph = useRef(null)
  const [open, setOpen] = useState(false)
  const [clipped, setClipped] = useState(false)

  useEffect(() => {
    const el = paragraph.current
    if (!el) return
    function check() {
      // once it is open there is nothing clipped to measure, so keep the button
      if (!open) setClipped(el.scrollHeight > el.clientHeight + 1)
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [text, open])

  return (
    <>
      <p
        ref={paragraph}
        className={[
          'synopsis',
          !open && 'synopsis-clamped',
          !open && clipped && 'synopsis-fade',
        ]
          .filter(Boolean)
          .join(' ')}
        // tapping the text does the same as the button below it
        onClick={clipped ? () => setOpen(!open) : undefined}
      >
        {text}
      </p>
      {clipped && (
        <button
          type="button"
          className="read-more"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </>
  )
}

// The newest rating of a movie, with the one before it if it was rated twice.
// Rows arrive newest first.
function MovieRating({ rows }) {
  const [latest, before] = rows.filter((r) => r.rating !== null)
  return (
    <div className="my-rating">
      <strong>{formatRating(latest.rating)}</strong>
      {latest.score_verdict && <span>{latest.score_verdict}</span>}
      {before && (
        <span className="my-rating-change">
          {formatRating(before.rating)} {'\u2192'} {formatRating(latest.rating)}
        </span>
      )}
    </div>
  )
}

// One bar for each rated season, using its newest rating. The best is yellow.
function SeasonRatings({ rows }) {
  const bySeason = new Map()
  for (const r of rows) {
    if (r.rating !== null && !bySeason.has(r.season_no)) {
      bySeason.set(r.season_no, Number(r.rating))
    }
  }
  const seasons = [...bySeason].sort(([a], [b]) => a - b)
  const best = Math.max(...bySeason.values())
  return (
    <ul className="season-bars">
      {seasons.map(([season, rating]) => (
        <li key={season} className={rating === best ? 'best' : undefined}>
          <span>{formatRating(rating)}</span>
          {/* ratings go up to 10, so a 10 is 60px tall */}
          <i aria-hidden="true" style={{ height: rating * 6 }} />
          <span>S{season}</span>
        </li>
      ))}
    </ul>
  )
}

// How many genres show on a phone before the "+N" pill
const MAX_PHONE_GENRES = 3

// The details of a title as a full page, for phones
function PageDetails({ item, isMovie, children }) {
  // Phones show the first 3 genres, and a "+N" pill opens up the rest
  const [showAllGenres, setShowAllGenres] = useState(false)
  const genres = item.genres ?? []
  const shownGenres = showAllGenres ? genres : genres.slice(0, MAX_PHONE_GENRES)
  const hiddenGenres = genres.length - shownGenres.length
  // A pending movie reads "Unwatched"
  const statusText = statusLabel(item.watch_status, isMovie)
  const hasStatus =
    (item.watch_status && item.watch_status !== 'Pre-Watched') ||
    (isMovie && item.seen_before_logging)

  const meta = [
    item.year_released,
    item.country,
    isMovie
      ? formatRuntime(item.runtime_mins)
      : item.progress && `${item.progress} seasons`,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')
  const by = isMovie ? item.director : item.platform
  // Movies show a "Pre-logged" pill instead, so no extra line
  const extra = isMovie ? null : item.show_status && `Show status: ${item.show_status}`

  return (
    <>
      <div className="title-banner" aria-hidden="true">
        {item.poster_path && <Poster path={item.poster_path} title="" />}
      </div>
      <div className="title-head">
        <div>
          <h2 className="title-name">{item.title}</h2>
          <p className="detail">{meta}</p>
          {by && (
            <p className="title-by">
              {isMovie ? 'Directed by' : 'On'} <strong>{by}</strong>
            </p>
          )}
          {genres.length > 0 && (
            <ul className="title-chips">
              {shownGenres.map((g) => (
                <li key={g}>{g}</li>
              ))}
              {hiddenGenres > 0 && (
                <li>
                  <button
                    type="button"
                    className="genre-more"
                    onClick={() => setShowAllGenres(true)}
                    aria-label={`Show ${hiddenGenres} more genres`}
                  >
                    +{hiddenGenres}
                  </button>
                </li>
              )}
            </ul>
          )}
          {hasStatus && (
            <ul className="title-chips">
              {/* Skip empty statuses, and skip Pre-Watched: the pill says it */}
              {item.watch_status && item.watch_status !== 'Pre-Watched' && (
                <li className={statusClass(statusText)}>{statusText}</li>
              )}
              {/* Comes from the flag, so it stays after a watch is logged */}
              {isMovie && item.seen_before_logging && (
                <li className={statusClass('Pre-logged')}>Pre-logged</li>
              )}
            </ul>
          )}
        </div>
        <Poster path={item.poster_path} title={item.title} className="title-poster" />
      </div>
      {item.synopsis && <Synopsis text={item.synopsis} />}
      {extra && <p className="detail title-extra">{extra}</p>}
      {children}
    </>
  )
}

const PHONE = '(max-width: 760px)'

// On a phone the details are a page, so the phone's back button has to
// close it. Opening adds a step to the browser history, and going back
// removes it. Tapping a bottom tab sends 'close-details'.
function usePageHistory(isPage, onClose) {
  const leaving = useRef(false)

  const back = useCallback(() => {
    // two quick taps must not go back two steps
    if (leaving.current) return
    leaving.current = true
    window.history.back()
  }, [])

  useEffect(() => {
    if (!isPage) return
    if (!window.history.state?.details) {
      window.history.pushState({ details: true }, '')
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') back()
    }
    window.addEventListener('popstate', onClose)
    window.addEventListener('close-details', back)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('popstate', onClose)
      window.removeEventListener('close-details', back)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isPage, onClose, back])

  return back
}

// The details window (a full page on phones). It looks the title up by its code,
// so it works the same from Home, Library and Rewatch.
// Give it key={code} so each title starts fresh.
export default function TitleDetails({ type, code, onClose }) {
  const dialog = useRef(null)
  const [result, setResult] = useState({ loading: true })
  const [sheet, setSheet] = useState(null)
  const changes = useWatchChanges()
  const isMovie = type === 'movie'
  const [isPage] = useState(() => window.matchMedia(PHONE).matches)
  const back = usePageHistory(isPage, onClose)

  useEffect(() => {
    if (dialog.current.open) return
    // the page is not modal, so the bottom tabs still work
    if (isPage) dialog.current.show()
    else dialog.current.showModal()
  }, [isPage])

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
  }, [type, code, isMovie, changes])

  const { loading, item, rows, error, historyError } = result

  // A pending movie reads "Unwatched"
  const statusText = statusLabel(item?.watch_status, isMovie)

  // the basics go in one line under the title
  const basics = item
    ? [
        item.year_released,
        item.country,
        isMovie ? formatRuntime(item.runtime_mins) : item.platform,
      ]
        .filter(Boolean)
        .join(' \u00b7 ')
    : ''

  const facts = item
    ? (isMovie
        ? [
            ['Director', item.director],
            ['Genres', item.genres?.join(', ')],
          ]
        : [
            ['Genres', item.genres?.join(', ')],
            ['Seasons watched', item.progress],
            ['Total seasons', item.total_seasons],
            ['Show status', item.show_status],
          ]
      ).filter(([, value]) => value !== null && value !== undefined && value !== '')
    : []

  // Movies and series can be logged here. A movie in progress is finished or
  // dropped. A season in progress gets its episodes updated, or is dropped.
  const ongoingWatch = rows?.find((r) => r.watch_status === 'Ongoing')
  const seen =
    isMovie && (item?.seen_before_logging || rows?.some((r) => r.watch_status === 'Finished'))
  function openSheet(kind, watch) {
    if (isMovie) {
      setSheet({
        movie: { code, title: item.title, year: item.year_released },
        kind,
        watch,
        rewatch: !!seen,
      })
    } else {
      setSheet({
        series: {
          code,
          title: item.title,
          year: item.year_released,
          seasons: item.total_seasons,
        },
        kind,
        watch,
      })
    }
  }
  const actions =
    item && rows ? (
      <div className="log-actions">
        {ongoingWatch ? (
          <>
            <button
              type="button"
              className="log-btn"
              onClick={() => openSheet(isMovie ? 'finish' : 'progress', ongoingWatch)}
            >
              {isMovie ? 'Finish' : 'Update progress'}
            </button>
            <button
              type="button"
              className="log-btn log-btn-quiet"
              onClick={() => openSheet('drop', ongoingWatch)}
            >
              Drop
            </button>
          </>
        ) : (
          <button
            type="button"
            className={seen ? 'log-btn log-btn-quiet' : 'log-btn'}
            onClick={() => openSheet(isMovie ? 'log' : 'pick')}
          >
            {seen ? 'Watch again' : 'Log'}
          </button>
        )}
      </div>
    ) : null

  const watches = (
    <section>
      <h3 className="section-title">My watches</h3>
      {historyError ? (
        <p className="note note-error">Could not load your watches: {historyError}</p>
      ) : rows?.length === 0 ? (
        <p className="note">No watches logged yet.</p>
      ) : (
        <ul className="history">
          {rows?.map((r) => (
            <Watch
              key={r.log_id}
              watch={r}
              onEdit={() => openSheet('edit', r)}
            />
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <dialog
      ref={dialog}
      className={isPage ? 'details title-page' : 'details'}
      aria-label={item ? item.title : 'Title details'}
      onClose={onClose}
      // a click on the dimmed area outside the window closes it
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="details-body">
        {isPage ? (
          <button type="button" className="title-back" aria-label="Back" onClick={back}>
            <span aria-hidden="true">{'\u2039'}</span>
          </button>
        ) : (
          <CloseButton onClick={() => dialog.current.close()} />
        )}

        {loading && <p className="note">Loading...</p>}
        {error && <p className="note note-error">{error}</p>}

        {item && isPage && (
          <PageDetails key={code} item={item} isMovie={isMovie}>
            {actions}
            {rows.some((r) => r.rating !== null) && (
              <section>
                <h3 className="title-label">My rating</h3>
                {isMovie ? <MovieRating rows={rows} /> : <SeasonRatings rows={rows} />}
              </section>
            )}
            {watches}
          </PageDetails>
        )}

        {item && !isPage && (
          <>
            <div className="details-main">
              <Poster path={item.poster_path} title={item.title} className="details-poster" />
              <div>
                <h2 className="details-title">{item.title}</h2>
                <p className="detail details-basics">{basics}</p>
                <div className="details-chips">
                  {/* Skip empty statuses, and skip Pre-Watched: the pill says it */}
                  {item.watch_status && item.watch_status !== 'Pre-Watched' && (
                    <span className={statusClass(statusText)}>{statusText}</span>
                  )}
                  {/* Comes from the flag, so it stays after a watch is logged */}
                  {isMovie && item.seen_before_logging && (
                    <span className={statusClass('Pre-logged')}>Pre-logged</span>
                  )}
                </div>
              </div>
            </div>

            <dl className="facts">
              {facts.map(([label, value]) => (
                <div key={label} className={label === 'Genres' ? 'fact-wide' : undefined}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {item.synopsis && (
              <section>
                <h3 className="section-title">Synopsis</h3>
                <Synopsis text={item.synopsis} />
              </section>
            )}

            {actions}
            {watches}
          </>
        )}
      </div>
      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </dialog>
  )
}
import { useOwner } from './owner'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import {
  formatRuntime,
  formatDateRange,
  formatRating,
  formatAverage,
  statusLabel,
  statusTone,
  seasonCode,
} from './format'
import Poster from './Poster'
import { usePosterColour } from './posterColour'
import CloseButton from './CloseButton'
import Icon from './Icon'
import ListButtons from './ListButtons'
import LogSheet from './LogSheet'
import SeriesSheet from './SeriesSheet'
import useTitleManage from './TitleManage'
import { useMemberships } from './listsData'
import { useWatchChanges } from './logWatch'
import { useRatingsHidden } from './ratingsHidden'
import { rememberOpened } from './recent'
import { ratingThemeColour } from './topRated'
import { useShare } from './useShare'
import { isOneSeason, pickOf, seasonChoices, shareOptions, shareTitles } from './shareTitle'
import { PHONE, PANEL } from './detailsLayout'

// "6 Nov 2026" for one day, "6 Nov - 4 Dec 2026" for longer
function watchDates({ start_date, end_date }) {
  return formatDateRange(start_date, end_date)
}

// "S01 · 4 Dec 2025 - 1 Mar 2026 · Finished · 7.3", to tell watches apart
function watchLabel(watch) {
  return [
    watch.season_no !== null ? seasonCode(watch.season_no) : null,
    watchDates(watch),
    watch.watch_status === 'Ongoing' ? 'In progress' : watch.watch_status,
    watch.rating !== null ? formatRating(watch.rating) : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')
}

// One logged watch with its rating and review. The three dots open the edit sheet.
function Watch({ watch, onEdit }) {
  const isSeason = watch.season_no !== null
  // "Finished" is the normal case, so only the other states get a word
  const state =
    watch.watch_status === 'Finished'
      ? null
      : [
          watch.watch_status === 'Ongoing' ? 'In progress' : watch.watch_status,
          isSeason ? `${watch.episodes_watched} of ${watch.total_episodes}` : null,
        ]
          .filter(Boolean)
          .join(' \u00b7 ')
  const tone = watch.watch_status === 'Dropped' ? 'dropped' : 'watching'

  return (
    <li className={isSeason ? 'watch-series' : 'watch-movie'}>
      <div className="watch-top">
        <div>
          {isSeason ? (
            <>
              <p className="watch-name">
                Season {watch.season_no}
                {watch.is_rewatch && <span className="watch-tag">Rewatch</span>}
                {state && <span className={`watch-tag watch-state tone-${tone}`}>{state}</span>}
              </p>
              <p className="watch-dates">{watchDates(watch)}</p>
            </>
          ) : (
            // a movie has no season to name, so its dates lead
            <p className="watch-name watch-name-plain">
              {watchDates(watch)}
              {watch.is_rewatch && <span className="watch-tag">Rewatch</span>}
              {state && <span className={`watch-tag watch-state tone-${tone}`}>{state}</span>}
            </p>
          )}
        </div>
        {watch.rating !== null && (
          <p className="watch-rating" style={{ color: ratingThemeColour(watch.rating) }}>{formatRating(watch.rating)}</p>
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

// The watches, newest first. A long history shows the latest few until asked.
function WatchList({ rows, onEdit }) {
  const [all, setAll] = useState(false)
  const long = rows.length > WATCHES_COLLAPSE_ABOVE
  const shown = long && !all ? rows.slice(0, WATCHES_SHOWN) : rows
  return (
    <>
      <ul className="history">
        {shown.map((r) => (
          <Watch key={r.log_id} watch={r} onEdit={onEdit ? () => onEdit(r) : undefined} />
        ))}
      </ul>
      {long && (
        <button type="button" className="read-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show less' : `Show all ${rows.length} watches`}
        </button>
      )}
    </>
  )
}

// "3 / 8" from the database. Partway through reads "3 of 8 seasons" beside the
// status. Not started or all watched, just "8 seasons" goes in the top line
function seasonCount(progress) {
  if (!progress) return {}
  const [seen, total] = progress.split('/').map(Number)
  const seasons = `${total} ${total === 1 ? 'season' : 'seasons'}`
  return seen > 0 && seen < total ? { partway: `${seen} of ${seasons}` } : { all: seasons }
}

const GENRES_SHOWN = 3

// Up to four watches show in full. More than that, the latest three show first.
const WATCHES_SHOWN = 3
const WATCHES_COLLAPSE_ABOVE = 4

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
function MovieRating({ rows, latestOnly = false }) {
  const [latest, before] = rows.filter((r) => r.rating !== null)
  if (!latest) return null
  return (
    <p className="td-rating">
      <strong style={{ color: ratingThemeColour(latest.rating) }}>{formatRating(latest.rating)}</strong>
      {latest.score_verdict && <span>{latest.score_verdict}</span>}
      {!latestOnly && before && Number(before.rating) !== Number(latest.rating) && (
        <span className="td-rating-change">
          was {formatRating(before.rating)}
        </span>
      )}
    </p>
  )
}

// Each rated season's newest rating. Rows arrive newest first.
function latestBySeason(rows) {
  const bySeason = new Map()
  for (const r of rows) {
    if (r.rating !== null && !bySeason.has(r.season_no)) {
      bySeason.set(r.season_no, Number(r.rating))
    }
  }
  return bySeason
}

// A series' score is the average of its seasons, as on Stats
function SeriesRating({ rows }) {
  const ratings = [...latestBySeason(rows).values()]
  if (ratings.length === 0) return null
  const average = formatAverage(ratings.reduce((sum, r) => sum + r, 0) / ratings.length)
  return (
    <p className="td-rating">
      <strong style={{ color: ratingThemeColour(Number(average)) }}>{average}</strong>
    </p>
  )
}

// One bar for each rated season, using its newest rating, in the rating's colour
function SeasonRatings({ rows }) {
  const seasons = [...latestBySeason(rows)].sort(([a], [b]) => a - b)
  return (
    <ul className="season-bars">
      {seasons.map(([season, rating]) => (
        <li key={season}>
          <span style={{ color: ratingThemeColour(rating) }}>{formatRating(rating)}</span>
          {/* ratings go up to 10, so a 10 is 60px tall */}
          <i aria-hidden="true" style={{ height: rating * 6, background: ratingThemeColour(rating) }} />
          <span>S{season}</span>
        </li>
      ))}
    </ul>
  )
}

const TMDB_WIDE = 'https://image.tmdb.org/t/p/w780'

// The same layout in the side panel, the window and the phone page.
// actions are the logging buttons; children go under the synopsis. guest
// leaves out the status, progress and the rating beside the poster.
function DetailsBody({ item, rows, isMovie, guest, actions, children }) {
  // A pending movie reads "Unwatched"
  const statusText = statusLabel(item.watch_status, isMovie)
  // a movie ends the top line with its runtime, a series with its seasons
  const count = isMovie ? {} : seasonCount(item.progress)
  const meta = [item.year_released, item.country, isMovie ? formatRuntime(item.runtime_mins) : count.all]
    .filter(Boolean)
    .join(' \u00b7 ')
  const director = isMovie ? item.director : null
  // the first three genres as chips, and how many more there are
  const genreList = item.genres ?? []
  const [allGenres, setAllGenres] = useState(false)
  const genres = allGenres ? genreList : genreList.slice(0, GENRES_SHOWN)
  const moreGenres = genreList.length - GENRES_SHOWN
  // Movies show "Pre-logged" beside the status instead
  const showStatus = isMovie ? null : item.show_status
  // with no wide picture, or one that will not load, the page stays as it was
  const [failed, setFailed] = useState(false)
  const wide = !!item.backdrop_path && !failed

  // director and genres, beside the poster
  const facts = (
    <>
      {director && (
        <p className="td-by td-credit">
          Directed by <strong>{director}</strong>
        </p>
      )}
      {genres.length > 0 && (
        <ul className="td-genres" aria-label="Genres">
          {genres.map((genre) => (
            <li key={genre}>{genre}</li>
          ))}
          {moreGenres > 0 && (
            <li>
              <button
                type="button"
                className="td-genres-more"
                aria-expanded={allGenres}
                onClick={() => setAllGenres(!allGenres)}
              >
                {allGenres ? 'Show less' : `+${moreGenres}`}
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  )

  return (
    <>
      {wide && (
        <div className="td-backdrop">
          <img
            src={`${TMDB_WIDE}${item.backdrop_path}`}
            alt=""
            decoding="async"
            onError={() => setFailed(true)}
          />
        </div>
      )}
      <div className="td-head">
        <Poster path={item.poster_path} title={item.title} className="td-poster" />
        <div className="td-info">
          <h2 className="td-title">{item.title}</h2>
          {meta && <p className="td-meta">{meta}</p>}
          {!guest && (
            <p className="td-statuses">
              {/* Skip empty statuses, and skip Pre-Watched: "Pre-logged" says it */}
              {item.watch_status && item.watch_status !== 'Pre-Watched' && (
                <span className={`td-status tone-${statusTone(item.watch_status, isMovie)}`}>
                  {statusText}
                </span>
              )}
              {/* Comes from the flag, so it stays after a watch is logged */}
              {isMovie && item.seen_before_logging && (
                <span className="td-status tone-pre">Pre-logged</span>
              )}
              {count.partway && <span className="td-progress">{count.partway}</span>}
            </p>
          )}
          {!guest && rows && (isMovie ? <MovieRating rows={rows} /> : <SeriesRating rows={rows} />)}
          {facts}
        </div>
      </div>
      {item.synopsis && <Synopsis text={item.synopsis} />}
      {actions}
      {showStatus && (
        <p className="td-fact">
          <span>Show status</span>
          <strong>{showStatus}</strong>
        </p>
      )}
      {children}
    </>
  )
}

// On a phone the details are a page, so the phone's back button has to
// close it. Opening adds a step to the browser history, and going back
// removes it. Tapping a bottom tab sends 'close-details'.
function usePageHistory(isPage, onClose) {
  const leaving = useRef(false)
  // how many pop-up steps were already there when the page opened
  const under = useRef(0)

  const back = useCallback(() => {
    // two quick taps must not go back two steps
    if (leaving.current) return
    leaving.current = true
    // something open on the page (like the list box) has its own step, so
    // one tap goes back past that too
    const extra = (window.history.state?.popup ?? 0) - under.current
    window.history.go(-1 - Math.max(0, extra))
  }, [])

  // onClose is new on each render of the screen behind. The ref keeps the
  // effect below from running again, which could miss the step back or add it
  // a second time while the page is closing.
  const latestClose = useRef(onClose)
  useEffect(() => {
    latestClose.current = onClose
  })

  useEffect(() => {
    if (!isPage) return
    if (!window.history.state?.details) {
      under.current = window.history.state?.popup ?? 0
      window.history.pushState({ ...window.history.state, details: true }, '')
    }
    // going back from a pop-up above the page lands on the page's own step
    const close = () => {
      // still here after going back, so the arrow must keep working
      leaving.current = false
      if (!window.history.state?.details) latestClose.current()
    }
    function onKeyDown(e) {
      // Escape with a pop-up open is for the pop-up
      if (e.key === 'Escape' && !document.querySelector('dialog:modal')) back()
    }
    window.addEventListener('popstate', close)
    window.addEventListener('close-details', back)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('popstate', close)
      window.removeEventListener('close-details', back)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isPage, back])

  return back
}

// The details window (a full page on phones). It looks the title up by its code,
// so it works the same from Home, Library and Rewatch.
// Give it key={code} so each title starts fresh.
// over puts the page above the search page, covering the bottom tabs too.
// panel shows it beside the list on wide screens, as the Library does.
export default function TitleDetails({ type, code, onClose, over = false, panel = false }) {
  const isOwner = useOwner()
  const dialog = useRef(null)
  const [result, setResult] = useState({ loading: true })
  const [sheet, setSheet] = useState(null)
  const { sharing, note: shareNote, share } = useShare()
  // the pictures to make are ticked from a list
  const [choosing, setChoosing] = useState(false)
  // 'show' and log_ids for a show with several seasons, or 'details', log_ids and
  // 'none' (the rating alone) for a longer show with one season watched
  const [ticked, setTicked] = useState([])
  const chooser = useRef(null)
  const changes = useWatchChanges()
  const removed = useRef(false) // nothing to load once it is gone
  const isMovie = type === 'movie'
  const memberships = useMemberships(type, code, isOwner)
  const [isPage] = useState(() => window.matchMedia(PHONE).matches)
  const [isPanel] = useState(() => panel && window.matchMedia(PANEL).matches)
  const back = usePageHistory(isPage, onClose)
  // only the owner has the switch, so visitors always see the ratings
  const hideRatings = useRatingsHidden() && isOwner

  useEffect(() => {
    if (dialog.current.open) return
    // the page and the panel are not modal, so the rest still works
    if (isPage || isPanel) dialog.current.show()
    else dialog.current.showModal()
  }, [isPage, isPanel])

  useEffect(() => {
    if (removed.current) return
    let cancelled = false
    async function load() {
      const column = isMovie ? 'movie_code' : 'series_code'
      const owned = isMovie ? 'library_movies' : 'library_series'
      const shared = isMovie ? 'guest_movies' : 'guest_series'
      const [info, history] = await Promise.all([
        supabase
          .from(isOwner ? owned : shared)
          .select('*')
          .eq(column, code)
          .single(),
        // visitors get the ratings alone, with no watches behind them
        supabase
          .from(isOwner ? 'watch_history' : 'guest_ratings')
          .select('*')
          .eq('media_type', type)
          .eq('code', code),
      ])
      if (cancelled || removed.current) return
      if (info.data) {
        rememberOpened({
          type,
          code,
          title: info.data.title,
          poster_path: info.data.poster_path,
        })
      }
      // newest first
      const rows = (history.data ?? []).map((r) => (isOwner ? r : { ...r, log_id: r.season_no ?? 0 })).sort(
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
  }, [type, code, isMovie, isOwner, changes])

  const { loading, item, rows, error, historyError } = result
  // the soft glow behind the top takes its colour from the poster
  const colour = usePosterColour(item?.poster_path)
  // Refresh and Remove, behind the "..." in the top corner
  const manage = useTitleManage({
    type,
    code,
    // only once the watches are known, so Remove never guesses there are none
    item: isOwner && rows ? item : null,
    watches: rows?.length ?? 0,
    onRemoved: () => closeRemoved(),
  })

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
          tmdbId: item.tmdb_id,
        },
        kind,
        watch,
      })
    }
  }
  // Turns the title into pictures to share: one for each pick
  function shareCards(picks) {
    share(() => shareTitles({ item, rows, isMovie }, picks), {
      saved:
        picks.length > 1
          ? `${picks.length} pictures saved to your downloads.`
          : undefined,
    })
  }

  const seasonWatches = isMovie ? [] : seasonChoices(rows)
  const bySeason = new Set(seasonWatches.map((w) => w.season_no)).size > 1

  // Pictures are ticked from a list. A show with several seasons has the
  // details, the whole show and each season. Anything else has its details and each review, and a
  // longer show with one season watched also has the rating alone. Nothing logged yet leaves only the details, so no question.
  const options = bySeason ? [] : shareOptions(rows, isMovie, isOneSeason(item, rows))
  function startShare() {
    if (bySeason) {
      setTicked(['show'])
      setChoosing(true)
      return
    }
    if (options.length === 1) {
      shareCards([pickOf(options[0])])
      return
    }
    setTicked(['details'])
    setChoosing(true)
  }

  function toggle(id) {
    setTicked((now) => (now.includes(id) ? now.filter((t) => t !== id) : [...now, id]))
  }

  // the newest watch of each season
  function tickEverySeason() {
    const first = new Map()
    for (const w of seasonWatches) {
      if (!first.has(w.season_no)) first.set(w.season_no, w.log_id)
    }
    setTicked([...first.values()])
  }

  function makePicture() {
    setChoosing(false)
    if (!bySeason) {
      shareCards(options.filter((o) => ticked.includes(o.id)).map(pickOf))
      return
    }
    shareCards([
      ...(ticked.includes('details') ? [{ details: true }] : []),
      ...(ticked.includes('show') ? [{}] : []),
      ...seasonWatches
        .filter((w) => ticked.includes(w.log_id))
        .map((pick) => ({ pick, season: true })),
    ])
  }

  // the question gets focus, so it is not missed
  useEffect(() => {
    if (choosing) chooser.current?.focus()
  }, [choosing])

  const actions =
    isOwner && item && rows ? (
      <>
      <div className="log-actions">
        {ongoingWatch ? (
          <>
            <button
              type="button"
              className="log-btn"
              aria-label={isMovie ? 'Finish' : 'Set Episode'}
              title={isMovie ? 'Finish' : 'Set Episode'}
              onClick={() => openSheet(isMovie ? 'finish' : 'progress', ongoingWatch)}
            >
              <Icon name={isMovie ? 'check' : 'forward'} size={20} />
            </button>
            <button
              type="button"
              className="share-button"
              aria-label="Drop"
              title="Drop"
              onClick={() => openSheet('drop', ongoingWatch)}
            >
              <Icon name="ban" size={20} />
            </button>
          </>
        ) : (
          <button
            type="button"
            className="log-btn"
            aria-label={seen ? 'Rewatch' : 'Log'}
            title={seen ? 'Rewatch' : 'Log'}
            onClick={() => openSheet(isMovie ? 'log' : 'pick')}
          >
            <Icon name={seen ? 'redo' : 'pencil'} size={20} />
          </button>
        )}
        <button
          type="button"
          className="share-button"
          aria-label={`Share ${item.title}`}
          title="Share as a picture"
          disabled={sharing || choosing}
          aria-expanded={choosing}
          onClick={startShare}
        >
          <Icon name="share" size={20} />
        </button>
        <ListButtons type={type} code={code} title={item.title} memberships={memberships} />
      </div>
      {choosing && (
        <fieldset className="td-confirm share-choice" ref={chooser} tabIndex={-1}>
          <legend>Which pictures do you want?</legend>
          {bySeason ? (
            <>
              <button type="button" className="read-more" onClick={tickEverySeason}>
                Tick every season
              </button>
              <label className="share-option">
                <input
                  type="checkbox"
                  checked={ticked.includes('details')}
                  onChange={() => toggle('details')}
                />
                <span>
                  <strong>Details</strong>
                  <em>Poster, seasons and synopsis</em>
                </span>
              </label>
              <label className="share-option">
                <input
                  type="checkbox"
                  checked={ticked.includes('show')}
                  onChange={() => toggle('show')}
                />
                <span>
                  <strong>Whole show</strong>
                  <em>The season ratings together</em>
                </span>
              </label>
              {seasonWatches.map((w) => (
                <label key={w.log_id} className="share-option">
                  <input
                    type="checkbox"
                    checked={ticked.includes(w.log_id)}
                    onChange={() => toggle(w.log_id)}
                  />
                  <span>
                    <strong>{watchLabel(w)}</strong>
                    <em>{w.review || 'No review'}</em>
                  </span>
                </label>
              ))}
            </>
          ) : (
            <>
              {options.map((option) => (
                <label key={option.id} className="share-option">
                  <input
                    type="checkbox"
                    checked={ticked.includes(option.id)}
                    onChange={() => toggle(option.id)}
                  />
                  <span>
                    {option.id === 'details' ? (
                      <>
                        <strong>Details</strong>
                        <em>{isMovie ? 'Poster, runtime and synopsis' : 'Poster, seasons and synopsis'}</em>
                      </>
                    ) : option.id === 'none' ? (
                      <>
                        <strong>Rating only</strong>
                        <em>No review</em>
                      </>
                    ) : (
                      <>
                        <strong>{watchLabel(option.watch)}</strong>
                        <em>{option.watch.review}</em>
                      </>
                    )}
                  </span>
                </label>
              ))}
            </>
          )}
          <div className="td-manage-row">
            <button
              type="button"
              className="log-btn"
              disabled={ticked.length === 0}
              onClick={makePicture}
            >
              {ticked.length > 1 ? `Make ${ticked.length} pictures` : 'Make picture'}
            </button>
            <button type="button" className="log-btn log-btn-quiet" onClick={() => setChoosing(false)}>
              Cancel
            </button>
          </div>
        </fieldset>
      )}
      {shareNote && (
        <p className="note" role="status">
          {shareNote}
        </p>
      )}
      </>
    ) : null

  const watches = (
    <section>
      <h3 className="section-title">
        My watches{rows?.length > 0 && ` \u00b7 ${rows.length}`}
      </h3>
      {historyError ? (
        <p className="note note-error">Could not load your watches: {historyError}</p>
      ) : rows?.length === 0 ? (
        <p className="note">No watches logged yet.</p>
      ) : (
        <WatchList rows={rows} key={code} onEdit={isOwner ? (r) => openSheet('edit', r) : undefined} />
      )}
    </section>
  )

  // Close first, so it doesn't try to load a title that is gone
  function closeRemoved() {
    removed.current = true
    if (isPage) back()
    else dialog.current.close()
  }

  let className = 'details'
  if (isPage) className = over ? 'details title-page over' : 'details title-page'
  else if (isPanel) className = 'details details-panel'

  return (
    <dialog
      ref={dialog}
      className={className}
      aria-label={item ? item.title : 'Details'}
      onClose={onClose}
      // a click on the dimmed area outside the window closes it
      onClick={(e) => !isPanel && e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div
        className={['details-body', colour && 'glow', hideRatings && 'ratings-hidden']
          .filter(Boolean)
          .join(' ')}
        style={colour && { '--glow-h': colour.hue, '--glow-s': `${colour.saturation}%` }}
      >
        {manage.menu}
        {isPage ? (
          <button type="button" className="title-back" aria-label="Back" onClick={back}>
            <Icon name="chevronLeft" size={24} />
          </button>
        ) : (
          <CloseButton onClick={() => dialog.current.close()} />
        )}
        {manage.panels}

        {loading && <p className="note">Loading...</p>}
        {error && <p className="note note-error">{error}</p>}

        {item && (
          <DetailsBody
            key={code}
            item={item}
            rows={rows}
            isMovie={isMovie}
            guest={!isOwner}
            actions={actions}
          >
            {/* visitors see a movie's rating here. Nothing rated, no section */}
            {!isOwner && isMovie && rows?.some((r) => r.rating !== null) && (
              <section>
                <h3 className="section-title">My rating</h3>
                <MovieRating rows={rows} latestOnly />
              </section>
            )}
            {/* for me, one bar says no more than the rating already shown, so
                wait for two. Visitors have only the bars. */}
            {!isMovie && rows && latestBySeason(rows).size > (isOwner ? 1 : 0) && (
              <section>
                <h3 className="section-title">My rating</h3>
                <SeasonRatings rows={rows} />
              </section>
            )}
            {isOwner && watches}
          </DetailsBody>
        )}
      </div>
      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </dialog>
  )
}
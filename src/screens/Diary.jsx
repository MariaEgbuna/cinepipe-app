import { useOwner } from '../owner'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import { formatRating } from '../format'
import { ratingThemeColour } from '../topRated'
import Poster from '../Poster'
import Icon from '../Icon'
import TitleDetails from '../TitleDetails'
import { LogButton } from '../PageBar'
import { fetchAll, fetchLibrary } from '../fetchAll'
import Toggle from '../Toggle'
import { FilterButton, FilterSheet } from '../Filters'
import { monthDump } from '../monthDump'
import { watchDate } from '../watchDate'
import { shareFailure } from '../shareImage'
import { shareMonth } from '../shareMonth'
import { shareWatching } from '../shareWatching'
import ReviewResults from '../ReviewResults'

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

function toDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// spelled out, as some browsers write "Sept"
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthShort = (month) => SHORT[Number(month) - 1]

const monthLong = (key) =>
  toDate(`${key}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

// "2026-12" for today
function thisMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

// The sheet behind the month name: a year, then one of its months.
// Months with nothing logged can't be picked.
function MonthPicker({ months, year, month, onPick, onClose }) {
  const dialog = useRef(null)
  const years = [...new Set(months.map((m) => m.key.slice(0, 4)))].sort()
  const [shownYear, setShownYear] = useState(year === 'all' ? years.at(-1) : year)
  const [chosen, setChosen] = useState(month)
  const count = (key) => months.find((m) => m.key === key)?.watches.length ?? 0
  const latest = months.find((m) => m.key <= thisMonth()) ?? months[0]

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  function pick(next) {
    onPick(next)
    dialog.current.close()
  }

  const chosenKey = chosen !== 'all' ? `${shownYear}-${chosen}` : null
  const chosenCount = chosenKey ? count(chosenKey) : 0

  return (
    <dialog
      ref={dialog}
      className="log-sheet month-sheet"
      aria-labelledby="month-sheet-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="log-body">
        <div className="log-grip" aria-hidden="true" />
        <div className="month-sheet-head">
          <h2 id="month-sheet-title">Jump to month</h2>
          {latest && (
            <button
              type="button"
              className="head-link"
              onClick={() => pick({ year: latest.key.slice(0, 4), month: latest.key.slice(5) })}
            >
              This month
            </button>
          )}
        </div>

        <p className="sheet-label">Year</p>
        <div className="year-chips">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className={y === shownYear ? 'year-chip active' : 'year-chip'}
              aria-pressed={y === shownYear}
              onClick={() => {
                setShownYear(y)
                setChosen('all')
              }}
            >
              {y}
            </button>
          ))}
        </div>

        <div className="sheet-label-row">
          <p className="sheet-label">Month</p>
          <button
            type="button"
            className="head-link"
            onClick={() => pick({ year: shownYear, month: 'all' })}
          >
            All of {shownYear}
          </button>
        </div>
        <div className="month-grid">
          {MONTHS.map((m) => {
            const key = `${shownYear}-${m}`
            const empty = count(key) === 0
            return (
              <button
                key={m}
                type="button"
                className={chosen === m && !empty ? 'month-cell active' : 'month-cell'}
                disabled={empty}
                onClick={() => {
                  setChosen(m)
                  pick({ year: shownYear, month: m })
                }}
              >
                {monthShort(m)}
              </button>
            )
          })}
        </div>
        <p className="month-sheet-foot">
          {chosenKey
            ? `${monthLong(chosenKey)} · ${chosenCount} ${chosenCount === 1 ? 'log' : 'logs'}`
            : `${shownYear}`}
        </p>
      </div>
    </dialog>
  )
}

// "‹ December 2026 ›". The arrows step through months with watches, and
// tapping the name opens the month picker.
function MonthSwitcher({ months, year, month, onPick }) {
  const [choosing, setChoosing] = useState(false)
  // months are newest first, so the older one comes after
  const index = months.findIndex((m) => m.key === `${year}-${month}`)
  const older = index >= 0 ? months[index + 1] : undefined
  const newer = index > 0 ? months[index - 1] : undefined
  const go = (m) => onPick({ year: m.key.slice(0, 4), month: m.key.slice(5) })

  let label = 'All time'
  if (index >= 0) label = months[index].label
  else if (year !== 'all') label = `All of ${year}`

  return (
    <div className="switcher">
      <button
        type="button"
        className="switcher-arrow"
        aria-label="Older month"
        disabled={!older}
        onClick={() => go(older)}
      >
        <Icon name="chevronLeft" />
      </button>
      <button
        type="button"
        className="switcher-label"
        aria-haspopup="dialog"
        onClick={() => setChoosing(true)}
      >
        {label}
        <Icon name="chevronDown" size={16} />
      </button>
      <button
        type="button"
        className="switcher-arrow"
        aria-label="Newer month"
        disabled={!newer}
        onClick={() => go(newer)}
      >
        <Icon name="chevronRight" />
      </button>
      {choosing && (
        <MonthPicker
          months={months}
          year={year}
          month={month}
          onPick={onPick}
          onClose={() => setChoosing(false)}
        />
      )}
    </div>
  )
}

// A month's watches (already newest first), split into days
function byDay(watches) {
  const days = []
  for (const watch of watches) {
    const date = watchDate(watch)
    if (days.at(-1)?.date !== date) days.push({ date, watches: [] })
    days.at(-1).watches.push(watch)
  }
  return days
}

// "Wednesday 2" for screen readers, and the pieces for the date beside the day
function dayParts(isoDate) {
  const date = toDate(isoDate)
  return {
    full: `${date.toLocaleDateString('en-GB', { weekday: 'long' })} ${date.getDate()}`,
    number: date.getDate(),
    weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }),
    // "Thu 10 Dec", the heading on phones
    short: date.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }),
  }
}

// Newest first, split into months
function byMonth(watches) {
  const sorted = [...watches].sort(
    (a, b) =>
      watchDate(b).localeCompare(watchDate(a)) ||
      String(b.start_date).localeCompare(String(a.start_date)) ||
      b.log_id - a.log_id,
  )
  const months = []
  for (const watch of sorted) {
    const key = watchDate(watch).slice(0, 7)
    if (months.at(-1)?.key !== key) months.push({ key, label: monthLong(key), watches: [] })
    months.at(-1).watches.push(watch)
  }
  return months
}

const STATUS_WORDS = { Ongoing: 'In progress', 'On-Hold': 'On hold' }

function Entry({ watch, title, onOpen }) {
  const name = title?.title ?? watch.code
  const isSeason = watch.season_no !== null
  const ongoing = watch.watch_status === 'Ongoing'
  const total = Number(watch.total_episodes)
  const done = Number(watch.episodes_watched) || 0
  const status = STATUS_WORDS[watch.watch_status] ?? watch.watch_status

  // "S03 · 3/13 eps" while in progress, "S07 · Rewatch · Finished" after
  const facts = [
    isSeason ? `S${String(watch.season_no).padStart(2, '0')}` : null,
    isSeason && watch.watch_status !== 'Finished'
      ? `${watch.episodes_watched}/${watch.total_episodes ?? '?'} eps`
      : null,
    watch.is_rewatch ? 'rewatch' : null,
    ongoing ? null : status,
  ].filter(Boolean)

  return (
    <li>
      <button type="button" className="entry" aria-haspopup="dialog" onClick={onOpen}>
        <Poster path={title?.poster_path} title={name} />
        <span className="entry-text">
          <span className="entry-top">
            <span className="entry-title">{name}</span>
            {watch.rating !== null ? (
              <span className="entry-rating" style={{ color: ratingThemeColour(watch.rating) }}>{formatRating(watch.rating)}</span>
            ) : (
              ongoing && <span className="entry-progress">{status}</span>
            )}
          </span>
          <span className="entry-facts">
            {facts.map((fact, i) => (
              <span key={fact}>
                {i > 0 && ' · '}
                {fact === 'rewatch' ? (
                  <>
                    <Icon name="rewatch" size={14} /> Rewatch
                  </>
                ) : (
                  fact
                )}
              </span>
            ))}
          </span>
          {ongoing && isSeason && total > 0 && (
            <span
              className="now-bar entry-bar"
              role="img"
              aria-label={`${done} of ${total} episodes watched`}
            >
              <span style={{ width: `${Math.min(100, (done / total) * 100)}%` }} />
            </span>
          )}
          {watch.review && <span className="entry-review">{watch.review}</span>}
        </span>
      </button>
    </li>
  )
}

// The month as a calendar. Days with watches are marked, and tapping one
// scrolls to it. Today is green.
function Calendar({ monthKey, days }) {
  const first = toDate(`${monthKey}-01`)
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  // Monday first
  const blanks = (first.getDay() + 6) % 7
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const logged = new Set(days.map((d) => d.date))

  return (
    <div className="card calendar">
      <p className="card-label">{first.toLocaleDateString('en-GB', { month: 'long' })}</p>
      <div className="cal-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="cal-head" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const date = `${monthKey}-${String(i + 1).padStart(2, '0')}`
          const className = [
            'cal-day',
            logged.has(date) && 'logged',
            date === today && 'today',
          ]
            .filter(Boolean)
            .join(' ')
          return logged.has(date) ? (
            <button
              key={date}
              type="button"
              className={className}
              aria-label={`Go to ${dayParts(date).full}`}
              onClick={() =>
                document
                  .getElementById(`day-${date}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              {i + 1}
            </button>
          ) : (
            <span key={date} className={className}>
              {i + 1}
            </span>
          )
        })}
      </div>
    </div>
  )
}

// type is the Movies / Series filter, named in the label so the
// numbers say what they count
function MonthTotals({ watches, single, type, watching }) {
  const finished = watches.filter((w) => w.watch_status === 'Finished').length
  const rewatches = watches.filter((w) => w.is_rewatch).length
  return (
    <div className="card rail-totals">
      <p className="card-label">
        {watching ? 'In progress' : single ? 'This month' : 'This period'}
        {type !== 'all' && (
          <span className="card-label-soft">{type === 'movie' ? 'movies' : 'series'}</span>
        )}
      </p>
      <dl>
        <dt>Logged</dt>
        <dd>{watches.length}</dd>
        {!watching && (
          <>
            <dt>Finished</dt>
            <dd>{finished}</dd>
          </>
        )}
        <dt>Rewatches</dt>
        <dd>{rewatches}</dd>
      </dl>
    </div>
  )
}

// Turns the month on screen into a picture to share
// what the share button will put in the picture
const SHARE_WHAT = { all: 'this month', movie: "this month's movies", series: "this month's series" }

// The Show menu: how a watch ended, or whether it was a rewatch
const SHOW = [
  { id: 'all', label: 'Everything', matches: () => true },
  { id: 'ongoing', label: 'In progress', matches: (w) => w.watch_status === 'Ongoing' },
  { id: 'finished', label: 'Finished', matches: (w) => w.watch_status === 'Finished' },
  { id: 'first', label: 'First watches', matches: (w) => !w.is_rewatch },
  { id: 'rewatch', label: 'Rewatches', matches: (w) => w.is_rewatch },
  { id: 'dropped', label: 'Dropped', matches: (w) => w.watch_status === 'Dropped' },
]

function MonthShare({ label, monthKey, type, show, dump }) {
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')

  async function share() {
    setSharing(true)
    setNote('')
    try {
      const kind = type === 'all' ? '' : `-${type === 'movie' ? 'movies' : 'series'}`
      const only = { first: '-first-watches', rewatch: '-rewatches' }[show] ?? ''
      const fileName = `cinepipe-${monthKey}${kind}${only}`
      if ((await shareMonth({ fileName, label, type, dump })) === 'saved') {
        setNote('Picture saved to your downloads.')
      }
    } catch (error) {
      setNote(shareFailure(error))
    }
    setSharing(false)
  }

  return (
    <>
      <button
        type="button"
        className="share-button month-share"
        aria-label={`Share ${SHARE_WHAT[type]}: ${label}`}
        title={`Share ${SHARE_WHAT[type]}`}
        disabled={sharing}
        onClick={share}
      >
        <Icon name="share" size={16} />
      </button>
      {note && (
        <p className="month-share-note" role="status">
          {note}
        </p>
      )}
    </>
  )
}

// The share button for the In progress view. It makes a picture of the
// titles on screen, each with its poster, season and how far in.
function ProgressShare({ items, type }) {
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')

  async function share() {
    setSharing(true)
    setNote('')
    try {
      if ((await shareWatching(items, type)) === 'saved') {
        setNote('Picture saved to your downloads.')
      }
    } catch (error) {
      setNote(shareFailure(error))
    }
    setSharing(false)
  }

  return (
    <>
      <button
        type="button"
        className="share-button month-share"
        aria-label="Share what I am watching"
        title="Share what I am watching"
        disabled={sharing}
        onClick={share}
      >
        <Icon name="share" size={16} />
      </button>
      {note && (
        <p className="month-share-note" role="status">
          {note}
        </p>
      )}
    </>
  )
}

// active is true while the Diary tab is showing
export default function Diary({ active, onSearch }) {
  const isOwner = useOwner()
  const [watches, setWatches] = useState([])
  const [titles, setTitles] = useState(new Map())
  const [minutes, setMinutes] = useState(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()

  const [picked, setPicked] = useState(null)
  const [type, setType] = useState('all')
  const [show, setShow] = useState('all')
  const [choosing, setChoosing] = useState(false)
  // null until the search icon is tapped, then what has been typed
  const [reviewSearch, setReviewSearch] = useState(null)

  if (active && !visited) setVisited(true)

  // The Diary opens on your latest month until you pick something else
  const months = byMonth(watches)
  const latest = months[0]?.key
  const { year, month } = picked ?? {
    year: latest?.slice(0, 4) ?? 'all',
    month: latest?.slice(5) ?? 'all',
  }
  // In progress looks at every month, since a show still being watched has no
  // end date and would otherwise only appear in the month it was started
  const watching = show === 'ongoing'
  const single = !watching && year !== 'all' && month !== 'all'
  const matchesShow = SHOW.find((s) => s.id === show).matches
  const inPeriod = watching
    ? months
    : months.filter(
        (m) =>
          (year === 'all' || m.key.startsWith(`${year}-`)) &&
          (month === 'all' || m.key.endsWith(`-${month}`)),
      )
  // Show and Movies / Series narrow the entries. The counts follow Show.
  const periodWatches = inPeriod.flatMap((m) => m.watches).filter(matchesShow)
  const count = (kind) => periodWatches.filter((w) => w.media_type === kind).length
  const shown = inPeriod
    .map((m) => ({
      ...m,
      watches: m.watches.filter(
        (w) => matchesShow(w) && (type === 'all' || w.media_type === type),
      ),
    }))
    .filter((m) => m.watches.length > 0)
  // The rail describes the entries on screen, so the calendar and the totals
  // both follow the two filters too
  const shownWatches = shown.flatMap((m) => m.watches)
  // what the In progress picture needs from each of them
  const inProgress = watching
    ? shownWatches.map((w) => ({
        name: titles.get(`${w.media_type}:${w.code}`)?.title ?? w.code,
        type: w.media_type,
        poster: titles.get(`${w.media_type}:${w.code}`)?.poster_path,
        season: w.season_no,
        watched: Number(w.episodes_watched) || 0,
        total: w.total_episodes,
      }))
    : []

  // Runs the first time you open the Diary
  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [history, movies, series, lengths] = await Promise.all([
        fetchAll('watch_history'),
        fetchLibrary('library_movies', 'movie_code, title, poster_path, seen_before_logging'),
        fetchLibrary('library_series', 'series_code, title, poster_path'),
        // only the share picture needs these, so the Diary opens without them
        fetchAll('watch_minutes'),
      ])
      const failed = history.error || movies.error || series.error
      if (failed) {
        setError(failed.message)
      } else {
        setTitles(
          new Map([
            ...movies.data.map((m) => [`movie:${m.movie_code}`, m]),
            ...series.data.map((s) => [`series:${s.series_code}`, s]),
          ]),
        )
        setWatches(history.data)
        setMinutes(
          new Map(
            (lengths.data ?? []).map((m) => [
              `${m.media_type}-${m.log_id}`,
              Number(m.minutes) || 0,
            ]),
          ),
        )
      }
      setLoading(false)
    }
    load()
  }, [visited, changes])

  const ready = !loading && !error && months.length > 0
  // while searching, the month and filters make way for the search box
  const searching = isOwner && ready && reviewSearch !== null

  // the picture covers the month, narrowed like the list. It only counts
  // finished watches, so Dropped has no picture (Year in review has one).
  const forPicture = watches.filter(
    (w) => matchesShow(w) && (type === 'all' || w.media_type === type),
  )
  const dump =
    ready && single && show !== 'dropped'
      ? monthDump(forPicture, `${year}-${month}`, minutes, titles)
      : null
  const canShare = isOwner && dump !== null && dump.items.length > 0
  const canShareProgress = isOwner && inProgress.length > 0

  return (
    <section className="diary">
      <h1 className="sr-only">Diary</h1>
      <div className="diary-bar">
        {searching && (
          <div className="review-search">
            <input
              className="list-search"
              type="search"
              enterKeyHint="search"
              aria-label="Search your reviews"
              placeholder="Search your reviews"
              autoFocus
              value={reviewSearch}
              onChange={(e) => setReviewSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') setReviewSearch(null)
              }}
            />
            <button
              type="button"
              className="icon-button"
              aria-label="Close review search"
              data-back
              onClick={() => setReviewSearch(null)}
            >
              <span aria-hidden="true">{'\u00d7'}</span>
            </button>
          </div>
        )}
        {ready && !searching && !watching && (
          <div className={canShare ? 'month-head has-share' : 'month-head'}>
            <MonthSwitcher months={months} year={year} month={month} onPick={setPicked} />
            {canShare && (
              <MonthShare
                // a new month starts without the last one's message
                key={`${year}-${month}-${type}-${show}`}
                type={type}
                show={show}
                label={monthLong(`${year}-${month}`)}
                monthKey={`${year}-${month}`}
                dump={dump}
              />
            )}
          </div>
        )}
        {ready && !searching && watching && (
          // no months here, so the picker becomes a title
          <div className={canShareProgress ? 'month-head has-share' : 'month-head'}>
            <div className="switcher">
              <span className="switcher-label switcher-title">In progress</span>
            </div>
            {canShareProgress && (
              <ProgressShare key={type} items={inProgress} type={type} />
            )}
          </div>
        )}
        {ready && !searching && (
          <div className="diary-filters">
            <Toggle
              view={type}
              onChange={setType}
              options={[
                { id: 'all', label: 'All', count: periodWatches.length },
                { id: 'movie', label: 'Movies', count: count('movie') },
                { id: 'series', label: 'Series', count: count('series') },
              ]}
            />
            {isOwner && (
              <button
                type="button"
                className="icon-button review-search-open"
                aria-label="Search your reviews"
                title="Search your reviews"
                onClick={() => setReviewSearch('')}
              >
                <Icon name="search" size={18} />
              </button>
            )}
            <FilterButton
              name="Filter"
              filtered={show !== 'all'}
              onClick={() => setChoosing(true)}
            />
          </div>
        )}
        {isOwner && !searching && <LogButton onSearch={onSearch} />}
      </div>

      {choosing && (
        <FilterSheet
          name="Filter"
          fields={[
            {
              label: 'Show',
              value: show,
              onChange: setShow,
              choices: SHOW,
            },
          ]}
          onClear={() => setShow('all')}
          onClose={() => setChoosing(false)}
        />
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && watches.length === 0 && (
        <p className="note">No watches logged yet.</p>
      )}

      {searching && (
        <ReviewResults
          query={reviewSearch}
          watches={months.flatMap((m) => m.watches)}
          titles={titles}
          onOpen={setOpen}
        />
      )}

      {ready && !searching && (
        <div className="diary-layout">
          <div className="diary-list">
            {shown.length === 0 && (
              <p className="note">
                {watching
                  ? 'Nothing is in progress right now.'
                  : 'Nothing matches these filters in this period.'}
              </p>
            )}
            {shown.map((m) => (
              <div key={m.key} className="month">
                {/* the switcher already names a single month */}
                <h2 className={single ? 'sr-only' : 'month-title'}>
                  {m.label}
                  <span>
                    {m.watches.length} {m.watches.length === 1 ? 'entry' : 'entries'}
                  </span>
                </h2>
                {byDay(m.watches).map((day) => {
                  const parts = dayParts(day.date)
                  return (
                    <div key={day.date} id={`day-${day.date}`} className="day">
                      <h3 className="day-title">
                        <time dateTime={day.date}>
                          <span className="sr-only">{parts.full}</span>
                          <b aria-hidden="true">{parts.number}</b>
                          <span className="day-weekday" aria-hidden="true">
                            {parts.weekday}
                          </span>
                          <span className="day-short" aria-hidden="true">
                            {parts.short}
                          </span>
                        </time>
                      </h3>
                      <ul className="entries">
                        {day.watches.map((w) => (
                          <Entry
                            key={`${w.media_type}-${w.log_id}`}
                            watch={w}
                            title={titles.get(`${w.media_type}:${w.code}`)}
                            onOpen={() => setOpen({ type: w.media_type, code: w.code })}
                          />
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          <aside className="diary-rail" aria-label="Month at a glance">
            {single && (
              <Calendar
                monthKey={`${year}-${month}`}
                days={byDay(shownWatches)}
              />
            )}
            <MonthTotals
              watches={shownWatches}
              single={single}
              type={type}
              watching={watching}
            />
          </aside>
        </div>
      )}
    </section>
  )
}
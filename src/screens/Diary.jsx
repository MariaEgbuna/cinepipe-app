import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import { formatRating, statusClass } from '../format'
import Poster from '../Poster'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import Toggle from '../Toggle'

// The finish date if there is one, otherwise the start date
const diaryDate = (watch) => String(watch.end_date || watch.start_date).slice(0, 10)

function toDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function monthName(month) {
  return new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', {
    month: 'long',
  })
}

// "‹ December 2026 ›". The arrows step through months with watches, and
// tapping the name opens the Year and Month pickers.
function MonthSwitcher({ months, year, month, onPick, onYear }) {
  const [choosing, setChoosing] = useState(false)
  const years = [...new Set(months.map((m) => m.key.slice(0, 4)))]
  const inYear = months.filter((m) => m.key.startsWith(`${year}-`))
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
      <div className="switcher-row">
        <button
          type="button"
          className="switcher-arrow"
          aria-label="Older month"
          disabled={!older}
          onClick={() => go(older)}
        >
          &#8249;
        </button>
        <button
          type="button"
          className="switcher-label"
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
        >
          {label} <span aria-hidden="true">&#9662;</span>
        </button>
        <button
          type="button"
          className="switcher-arrow"
          aria-label="Newer month"
          disabled={!newer}
          onClick={() => go(newer)}
        >
          &#8250;
        </button>
      </div>
      {choosing && (
        <div className="switcher-panel">
          <label className="filter">
            Year
            <select value={year} onChange={(e) => onYear(e.target.value)}>
              <option value="all">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="filter">
            Month
            <select
              value={month}
              disabled={year === 'all'}
              onChange={(e) => onPick({ year, month: e.target.value })}
            >
              <option value="all">All months</option>
              {inYear.map((m) => (
                <option key={m.key} value={m.key.slice(5)}>
                  {monthName(m.key.slice(5))}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}

// A month's watches (already newest first), split into days
function byDay(watches) {
  const days = []
  for (const watch of watches) {
    const date = diaryDate(watch)
    if (days.at(-1)?.date !== date) days.push({ date, watches: [] })
    days.at(-1).watches.push(watch)
  }
  return days
}

// "Wednesday 2" for screen readers, and the pieces for the date beside the day
function dayName(isoDate) {
  const date = toDate(isoDate)
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' })
  return `${weekday} ${date.getDate()}`
}

function dayParts(isoDate) {
  const date = toDate(isoDate)
  return {
    number: date.getDate(),
    weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }),
  }
}

// Newest first, split into months
function byMonth(watches) {
  const sorted = [...watches].sort(
    (a, b) =>
      diaryDate(b).localeCompare(diaryDate(a)) ||
      String(b.start_date).localeCompare(String(a.start_date)) ||
      b.log_id - a.log_id,
  )
  const months = []
  for (const watch of sorted) {
    const key = diaryDate(watch).slice(0, 7)
    if (months.at(-1)?.key !== key) {
      const label = toDate(`${key}-01`).toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
      })
      months.push({ key, label, watches: [] })
    }
    months.at(-1).watches.push(watch)
  }
  return months
}

// "S03 · 2/8 episodes · In progress" (shown in capitals)
function entryFacts(watch) {
  const isSeason = watch.season_no !== null
  const status =
    watch.watch_status === 'Ongoing' ? 'In progress' : watch.watch_status
  return [
    isSeason ? `S${String(watch.season_no).padStart(2, '0')}` : null,
    isSeason && watch.watch_status !== 'Finished'
      ? `${watch.episodes_watched}/${watch.total_episodes ?? '?'} episodes`
      : null,
    watch.is_rewatch ? 'Rewatch' : null,
  ]
    .filter(Boolean)
    .concat(status ? [{ status }] : [])
}

function Entry({ watch, title, onOpen }) {
  const facts = entryFacts(watch)
  const name = title?.title ?? watch.code

  return (
    <li>
      <button
        type="button"
        className={watch.watch_status === 'Ongoing' ? 'entry ongoing' : 'entry'}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <Poster path={title?.poster_path} title={name} />
        <span className="entry-text">
          <span className="entry-title">{name}</span>
          <span className="entry-facts">
            {facts.map((fact, i) => (
              <span key={i}>
                {i > 0 && ' \u00b7 '}
                {fact.status ? (
                  <span className={`entry-status ${statusClass(watch.watch_status)}`}>
                    {fact.status}
                  </span>
                ) : (
                  fact
                )}
              </span>
            ))}
          </span>
          {watch.review && <span className="entry-review">{watch.review}</span>}
        </span>
        <span className="entry-rating">
          {watch.rating !== null && formatRating(watch.rating)}
        </span>
      </button>
    </li>
  )
}

// active is true while the Diary tab is showing
export default function Diary({ active }) {
  const [watches, setWatches] = useState([])
  const [titles, setTitles] = useState(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()

  const [picked, setPicked] = useState(null)
  const [type, setType] = useState('all')

  if (active && !visited) setVisited(true)

  // The Diary opens on your latest month until you pick something else
  const months = byMonth(watches)
  const latest = months[0]?.key
  const { year, month } = picked ?? {
    year: latest?.slice(0, 4) ?? 'all',
    month: latest?.slice(5) ?? 'all',
  }
  const inPeriod = months.filter(
    (m) =>
      (year === 'all' || m.key.startsWith(`${year}-`)) &&
      (month === 'all' || m.key.endsWith(`-${month}`)),
  )
  // Movies / Series narrows the entries. The counts follow the year and month.
  const periodWatches = inPeriod.flatMap((m) => m.watches)
  const count = (kind) => periodWatches.filter((w) => w.media_type === kind).length
  const shown = inPeriod
    .map((m) => ({
      ...m,
      watches: m.watches.filter((w) => type === 'all' || w.media_type === type),
    }))
    .filter((m) => m.watches.length > 0)

  // Picking a year jumps to its latest month
  function pickYear(next) {
    const first = months.find((m) => m.key.startsWith(`${next}-`))
    setPicked({ year: next, month: first ? first.key.slice(5) : 'all' })
  }

  // Runs the first time you open the Diary
  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [history, movies, series] = await Promise.all([
        fetchAll('watch_history'),
        supabase.from('library_movies').select('movie_code, title, poster_path'),
        supabase.from('library_series').select('series_code, title, poster_path'),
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
      }
      setLoading(false)
    }
    load()
  }, [visited, changes])

  return (
    <section className="diary">
      <div className="diary-head">
        <h1 className="sr-only">Diary</h1>
        {!loading && !error && months.length > 0 && (
          <MonthSwitcher
            months={months}
            year={year}
            month={month}
            onPick={setPicked}
            onYear={pickYear}
          />
        )}
        {!loading && !error && months.length > 0 && (
          <Toggle
            view={type}
            onChange={setType}
            options={[
              { id: 'all', label: 'All', count: periodWatches.length },
              { id: 'movie', label: 'Movies', count: count('movie') },
              { id: 'series', label: 'Series', count: count('series') },
            ]}
          />
        )}
      </div>

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && watches.length === 0 && (
        <p className="note">No watches logged yet.</p>
      )}

      {!loading && !error && watches.length > 0 && shown.length === 0 && (
        <p className="note">
          No {type === 'movie' ? 'movies' : 'series'} in this period.
        </p>
      )}

      {!loading &&
        !error &&
        shown.map((month) => (
          <div key={month.key} className="month">
            {/* the switcher already names a single month */}
            <h2 className={shown.length > 1 || year === 'all' ? 'month-title' : 'sr-only'}>
              {month.label}
              <span>
                {month.watches.length}{' '}
                {month.watches.length === 1 ? 'entry' : 'entries'}
              </span>
            </h2>
            {byDay(month.watches).map((day) => (
              <div key={day.date} className="day">
                <h3 className="day-title">
                  <time dateTime={day.date}>
                    <span className="sr-only">{dayName(day.date)}</span>
                    <b aria-hidden="true">{dayParts(day.date).number}</b>
                    <span aria-hidden="true">{dayParts(day.date).weekday}</span>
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
            ))}
          </div>
        ))}
    </section>
  )
}
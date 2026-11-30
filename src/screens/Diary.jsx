import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRating, statusClass } from '../format'
import Poster from '../Poster'
import TitleDetails from '../TitleDetails'

const PAGE_SIZE = 1000

// Supabase returns a limited number of rows per request (1000 by default),
// so keep asking until a short page comes back
async function loadWatches() {
  const rows = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('watch_history')
      .select('*')
      .order('media_type')
      .order('log_id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) return { error }
    rows.push(...data)
    if (data.length < PAGE_SIZE) return { data: rows }
  }
}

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

// Year and Month pickers. Only ones with watches are listed, newest first.
function Filters({ months, year, month, onYear, onMonth }) {
  const years = [...new Set(months.map((m) => m.key.slice(0, 4)))]
  const inYear = months.filter((m) => m.key.startsWith(`${year}-`))

  return (
    <div className="controls">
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
          onChange={(e) => onMonth(e.target.value)}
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
  )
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

function Entry({ watch, title, onOpen }) {
  const date = toDate(diaryDate(watch))
  const status =
    watch.watch_status === 'Finished'
      ? null
      : watch.watch_status === 'Ongoing'
        ? 'In progress'
        : watch.watch_status
  const name = title?.title ?? watch.code

  return (
    <li>
      <button
        type="button"
        className="entry"
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <time className="entry-date" dateTime={diaryDate(watch)}>
          <strong>{date.getDate()}</strong>
          <span>{date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
        </time>
        <Poster path={title?.poster_path} title={name} />
        <span className="entry-text">
          <span className="entry-title">{name}</span>
          {watch.season_no !== null && (
            <span className="detail">Season {watch.season_no}</span>
          )}
          {(status || watch.is_rewatch) && (
            <span className="entry-labels">
              {watch.is_rewatch && <span className="chip">Rewatch</span>}
              {status && (
                <span className={statusClass(watch.watch_status)}>{status}</span>
              )}
            </span>
          )}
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

  const [picked, setPicked] = useState(null)

  if (active && !visited) setVisited(true)

  // The Diary opens on your latest month until you pick something else
  const months = byMonth(watches)
  const latest = months[0]?.key
  const { year, month } = picked ?? {
    year: latest?.slice(0, 4) ?? 'all',
    month: latest?.slice(5) ?? 'all',
  }
  const shown = months.filter(
    (m) =>
      (year === 'all' || m.key.startsWith(`${year}-`)) &&
      (month === 'all' || m.key.endsWith(`-${month}`)),
  )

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
        loadWatches(),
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
  }, [visited])

  return (
    <section>
      <div className="screen-head">
        <h1 className="screen-title">Diary</h1>
        {!loading && !error && months.length > 0 && (
          <Filters
            months={months}
            year={year}
            month={month}
            onYear={pickYear}
            onMonth={(next) => setPicked({ year, month: next })}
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

      {!loading &&
        !error &&
        shown.map((month) => (
          <div key={month.key} className="month">
            <h2 className="month-title">
              {month.label}
              <span>
                {month.watches.length}{' '}
                {month.watches.length === 1 ? 'entry' : 'entries'}
              </span>
            </h2>
            <ul className="entries">
              {month.watches.map((w) => (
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
    </section>
  )
}

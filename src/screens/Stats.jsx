import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import Toggle from '../Toggle'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import YearReview from './YearReview'
import TopRated from './TopRated'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayIndex = (day) => DAYS.indexOf(String(day).trim().slice(0, 3))
// A genre needs this many ratings before it is ranked
const MIN_RATED = 3

const FULL_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]
const TOP_GENRES = 5

// The hours first, then a card each for movies and series
function Totals({ totals }) {
  // the database says "Movies" and "Series"
  const find = (kind) =>
    totals.find((t) => String(t.media_type).toLowerCase().startsWith(kind)) ?? {}
  const number = (t, field) => Number(t[field]) || 0
  const kinds = [
    { label: 'Movies', colour: 'var(--blue)', t: find('movie') },
    { label: 'Series', colour: 'var(--yellow)', t: find('series') },
  ]
  const hours = kinds.reduce((sum, k) => sum + number(k.t, 'hours'), 0)

  return (
    <>
      <div className="total-card">
        <p className="total-hours">
          <strong>{Math.round(hours)}</strong> hours watched
        </p>
        <div className="split-bar" role="img" aria-label="Movie hours and series hours">
          {kinds.map((k) => (
            <span key={k.label} style={{ flex: number(k.t, 'hours') }} />
          ))}
        </div>
      </div>
      <div className="kind-cards">
        {kinds.map(({ label, colour, t }) => (
          <div key={label} className="kind-card">
            <p className="kind-name">
              <i style={{ background: colour }} />
              {label}
            </p>
            <p className="kind-count">
              <strong>{number(t, 'unique_watch')}</strong> titles
            </p>
            <dl>
              <dt>Watches</dt>
              <dd>{number(t, 'total_logged')}</dd>
              <dt>Rewatches</dt>
              <dd>{number(t, 'rewatches')}</dd>
              <dt>Hours</dt>
              <dd>{number(t, 'hours')}</dd>
            </dl>
          </div>
        ))}
      </div>
    </>
  )
}

// The best five first. "Show all" adds the rest and how many were rated.
function Genres({ genres }) {
  const [type, setType] = useState('Movie')
  const [all, setAll] = useState(false)
  const mine = genres
    .filter((g) => g.media_type === type)
    .sort((a, b) => b.avg_rating - a.avg_rating || b.total_rated - a.total_rated)
  const ranked = mine.filter((g) => g.total_rated >= MIN_RATED)
  const few = mine.filter((g) => g.total_rated < MIN_RATED)
  const shown = all ? ranked : ranked.slice(0, TOP_GENRES)

  return (
    <>
      <div className="stats-head">
        <h2>Top genres</h2>
        {(ranked.length > TOP_GENRES || few.length > 0) && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show less' : 'Show all'}
          </button>
        )}
      </div>
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'Movie', label: 'Movies' },
          { id: 'Series', label: 'Series' },
        ]}
      />
      {ranked.length === 0 && <p className="note">Not enough ratings yet.</p>}
      <ul className="genre-list">
        {shown.map((g) => (
          <li key={g.genre}>
            <span>{g.genre}</span>
            <span className="genre-line" aria-hidden="true">
              <span style={{ width: `${Math.min(100, g.avg_rating * 10)}%` }} />
            </span>
            <span className="genre-value">
              {Number(g.avg_rating).toFixed(1)}
              {all && ` (${g.total_rated})`}
            </span>
          </li>
        ))}
      </ul>
      {all && few.length > 0 && (
        <p className="note">
          Too few to rank: {few.map((g) => `${g.genre} (${g.total_rated})`).join(', ')}
        </p>
      )}
    </>
  )
}

// A column for each day, the busiest in yellow. Tap one for its figures.
function Binges({ binges }) {
  const [picked, setPicked] = useState(null)
  const days = [...binges].sort((a, b) => dayIndex(a.day_short) - dayIndex(b.day_short))
  const most = Math.max(0, ...days.map((d) => Number(d.binge_count)))
  const busiest = days
    .filter((d) => most > 0 && Number(d.binge_count) === most)
    .map((d) => FULL_DAYS[dayIndex(d.day_short)])
  const chosen = days.find((d) => d.day_short === picked)

  let line = `You start most binges on ${busiest.join(' and ')}.`
  if (chosen) {
    line = `${FULL_DAYS[dayIndex(chosen.day_short)]}: ${chosen.binge_count} (${Math.round(chosen.share_pct)}%)`
  }

  return (
    <>
      <div className="stats-head">
        <h2>Binge habits</h2>
      </div>
      {most === 0 ? (
        <p className="note">No binges logged yet.</p>
      ) : (
        <>
          <p className="note" aria-live="polite">
            {line}
          </p>
          <div className="binge-chart">
            {days.map((d) => (
              <button
                key={d.day_short}
                type="button"
                className={Number(d.binge_count) === most ? 'top' : undefined}
                aria-label={`${d.day_short}: ${d.binge_count}`}
                aria-pressed={picked === d.day_short}
                onClick={() => setPicked(picked === d.day_short ? null : d.day_short)}
              >
                <span
                  className="binge-column"
                  style={{ height: `${(Number(d.binge_count) / most) * 72}px` }}
                />
                {d.day_short}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function AllTime({ totals, genres, binges }) {
  return (
    <>
      <Totals totals={totals} />
      <Genres genres={genres} />
      <Binges binges={binges} />
    </>
  )
}

export default function Stats({ active }) {
  const [view, setView] = useState('all')
  const [data, setData] = useState(null)
  const [titles, setTitles] = useState(new Map())
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()

  if (active && !visited) setVisited(true)

  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        return
      }
      const results = await Promise.all([
        supabase.from('lifetime_totals').select('*').order('media_type'),
        supabase.from('genre_ratings').select('*'),
        supabase.from('binge_patterns').select('*'),
        fetchAll('watch_history'),
        fetchAll('watch_minutes'),
        supabase.from('library_movies').select('movie_code, title, poster_path'),
        supabase.from('library_series').select('series_code, title, poster_path'),
      ])
      const failed = results.find((r) => r.error)
      if (failed) {
        setError(failed.error.message)
        return
      }
      const [totals, genres, binges, watches, minutes, movies, series] = results.map(
        (r) => r.data,
      )
      setTitles(
        new Map([
          ...movies.map((m) => [`movie:${m.movie_code}`, m]),
          ...series.map((s) => [`series:${s.series_code}`, s]),
        ]),
      )
      setData({
        totals,
        genres,
        binges,
        watches,
        minutes: new Map(
          minutes.map((m) => [`${m.media_type}-${m.log_id}`, Number(m.minutes) || 0]),
        ),
      })
    }
    load()
  }, [visited, changes])

  return (
    <section className="stats">
      <div className="screen-head">
        <h1 className="sr-only">Stats</h1>
        <Toggle
          view={view}
          onChange={setView}
          options={[
            { id: 'all', label: 'All time' },
            { id: 'year', label: 'Year in review' },
            { id: 'top', label: 'Rankings' },
          ]}
        />
      </div>

      {open && <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />}

      {error && <p className="note note-error">{error}</p>}
      {!error && !data && <p className="note">Loading...</p>}

      {data && view === 'all' && <AllTime {...data} />}
      {data && view === 'year' && (
        <YearReview watches={data.watches} minutes={data.minutes} />
      )}
      {data && view === 'top' && (
        <TopRated watches={data.watches} titles={titles} onOpen={setOpen} />
      )}
    </section>
  )
}
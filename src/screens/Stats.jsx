import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import Toggle from '../Toggle'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import Icon from '../Icon'
import { watchDate } from '../homeData'
import YearReview from './YearReview'
import TopRated from './TopRated'
import { topRated } from '../topRated'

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

const number = (t, field) => Number(t[field]) || 0
const grouped = (n, digits = 0) =>
  n.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })

// The hours first, then a card each for movies and series
function Totals({ totals }) {
  // the database says "Movies" and "Series"
  const find = (kind) =>
    totals.find((t) => String(t.media_type).toLowerCase().startsWith(kind)) ?? {}
  const kinds = [
    { label: 'Movies', colour: 'var(--blue)', t: find('movie') },
    { label: 'Series', colour: 'var(--yellow)', t: find('series') },
  ]
  const hours = kinds.reduce((sum, k) => sum + number(k.t, 'hours'), 0)

  return (
    <>
      <div className="card total-card">
        <p className="card-label">Total time</p>
        <p className="total-hours">
          <strong>{grouped(Math.round(hours))}</strong> hours
        </p>
        <div className="split-bar" role="img" aria-label="Movie hours and series hours">
          {kinds.map((k) => (
            <span key={k.label} style={{ flex: number(k.t, 'hours') }} />
          ))}
        </div>
        <p className="month-kinds">
          {kinds.map((k) => (
            <span key={k.label}>
              {k.label} {grouped(number(k.t, 'hours'), 1)}h
            </span>
          ))}
        </p>
      </div>
      {kinds.map(({ label, colour, t }) => (
        <div key={label} className="card kind-card">
          <p className="card-label kind-name">
            <i style={{ background: colour }} />
            {label}
          </p>
          <p className="kind-count">
            <strong>{grouped(number(t, 'unique_watch'))}</strong> titles
          </p>
          <dl>
            <dt>Watches</dt>
            <dd>{grouped(number(t, 'total_logged'))}</dd>
            <dt>Rewatches</dt>
            <dd>{grouped(number(t, 'rewatches'))}</dd>
            <dt>Hours</dt>
            <dd>{grouped(number(t, 'hours'), 1)}</dd>
          </dl>
        </div>
      ))}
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
    <div className="card genres-card">
      <div className="card-head">
        <h2 className="card-label">
          Top genres <span className="card-label-soft">by avg rating</span>
        </h2>
        <Toggle
          view={type}
          onChange={setType}
          options={[
            { id: 'Movie', label: 'Movies' },
            { id: 'Series', label: 'Series' },
          ]}
        />
      </div>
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
      {(ranked.length > TOP_GENRES || few.length > 0) && (
        <button
          type="button"
          className="more-link"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'Show fewer' : 'Show all genres'}
          <Icon name={all ? 'chevronDown' : 'chevronRight'} size={16} />
        </button>
      )}
    </div>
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

  let line = (
    <>
      You start most binges on <b>{busiest.join(' and ')}</b>
    </>
  )
  if (chosen) {
    line = `${FULL_DAYS[dayIndex(chosen.day_short)]}: ${chosen.binge_count} (${Math.round(chosen.share_pct)}%)`
  }

  return (
    <div className="card binge-card">
      <h2 className="card-label">Binge habits</h2>
      {most === 0 ? (
        <p className="note">No binges logged yet.</p>
      ) : (
        <>
          <p className="stats-line" aria-live="polite">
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
                  style={{ height: `${(Number(d.binge_count) / most) * 100}%` }}
                />
                {d.day_short[0]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// Hours of finished watches each year, movies in blue under series in yellow.
// Each column shows its total; tap one to see its movie and series hours.
function HoursByYear({ watches, minutes }) {
  const [picked, setPicked] = useState(null)
  const years = new Map()
  for (const w of watches) {
    if (w.watch_status !== 'Finished') continue
    const year = watchDate(w).slice(0, 4)
    if (!years.has(year)) years.set(year, { movie: 0, series: 0 })
    years.get(year)[w.media_type] += minutes.get(`${w.media_type}-${w.log_id}`) ?? 0
  }
  // the last six years with anything, oldest first
  const all = [...years].sort(([a], [b]) => a.localeCompare(b))
  const shown = all.slice(-6)
  // older years are left out, so say so
  const capped = all.length > shown.length
  const most = Math.max(1, ...shown.map(([, y]) => y.movie + y.series))

  // Whole hours. Series hours are the total minus movie hours, so the two
  // parts always add up to the number on the column.
  const split = (y) => {
    const total = Math.round((y.movie + y.series) / 60)
    const movie = Math.round(y.movie / 60)
    return { total, movie, series: total - movie }
  }

  // the latest year is described until you tap another
  const chosen = shown.find(([year]) => year === picked) ?? shown.at(-1)
  const parts = chosen && split(chosen[1])

  return (
    <div className="card years-card">
      <div className="card-head">
        {/* like Total time, only finished watches count, so a show you are
            partway through adds its hours when you finish it */}
        <h2 className="card-label">
          Hours by year{' '}
          <span className="card-label-soft">
            finished watches{capped && ' \u00b7 last 6 years'}
          </span>
        </h2>
        <p className="chart-key" aria-hidden="true">
          <span>
            <i style={{ background: 'var(--blue)' }} /> Movies
          </span>
          <span>
            <i style={{ background: 'var(--yellow)' }} /> Series
          </span>
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="note">Nothing finished yet.</p>
      ) : (
        <>
          <p className="stats-line years-line" aria-live="polite">
            {chosen[0]}: <b>{grouped(parts.total)}h</b> {'\u00b7'} {grouped(parts.movie)}h
            movies {'\u00b7'} {grouped(parts.series)}h series
          </p>
          <ul className="year-bars">
            {shown.map(([year, y]) => {
              const { total, movie, series } = split(y)
              return (
                <li key={year}>
                  <button
                    type="button"
                    className="year-bar"
                    aria-label={`${year}: ${total} hours, ${movie} movie hours, ${series} series hours`}
                    aria-pressed={chosen[0] === year}
                    onClick={() => setPicked(year)}
                  >
                    <span className="year-value" aria-hidden="true">
                      {grouped(total)}h
                    </span>
                    {/* scaled inside the room left by the two labels */}
                    <span
                      className="year-stack"
                      style={{ height: `calc((100% - 56px) * ${(y.movie + y.series) / most})` }}
                    >
                      <span style={{ flex: y.series, background: 'var(--yellow)' }} />
                      <span style={{ flex: y.movie, background: 'var(--blue)' }} />
                    </span>
                    <span className="year-name-label" aria-hidden="true">
                      {year}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

// Every title once, scored the same way as Rankings: the latest rating of
// each movie or season, and a series gets the average of its seasons
function titleRatings(watches) {
  return ['movie', 'series'].flatMap((type) =>
    topRated(watches, type, false, Infinity).map((t) => t.average),
  )
}

// How many titles got each rating, rounded to a whole number from 1 to 10
function RatingSpread({ watches }) {
  const counts = Array(10).fill(0)
  for (const rating of titleRatings(watches)) {
    const at = Math.min(10, Math.max(1, Math.round(rating)))
    counts[at - 1] += 1
  }
  const most = Math.max(...counts)
  const usual = counts.indexOf(most) + 1

  return (
    <div className="card spread-card">
      <h2 className="card-label">Rating spread</h2>
      {most === 0 ? (
        <p className="note">No ratings yet.</p>
      ) : (
        <>
          <ul className="spread-bars">
            {counts.map((n, i) => (
              <li
                key={i}
                className={n === most ? 'top' : undefined}
                aria-label={`Rated ${i + 1}: ${n}`}
              >
                <span style={{ height: `${Math.max(4, (n / most) * 100)}%` }} />
              </li>
            ))}
          </ul>
          <p className="spread-axis" aria-hidden="true">
            <span>1</span>
            <span>5</span>
            <span>10</span>
          </p>
          <p className="spread-line">
            You rate most titles around <b>{usual}</b>
          </p>
        </>
      )}
    </div>
  )
}

function AllTime({ totals, genres, binges, watches, minutes }) {
  return (
    <div className="stats-grid">
      <Totals totals={totals} />
      <Genres genres={genres} />
      <Binges binges={binges} />
      <HoursByYear watches={watches} minutes={minutes} />
      <RatingSpread watches={watches} />
    </div>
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
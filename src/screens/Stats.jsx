import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Toggle from '../Toggle'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import YearReview, { Figure } from './YearReview'
import TopRated from './TopRated'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayIndex = (day) => DAYS.indexOf(String(day).trim().slice(0, 3))
// A genre needs this many ratings before it is ranked
const MIN_RATED = 3

function Bar({ label, percent, value }) {
  return (
    <li className="bar-row">
      <span>{label}</span>
      <span className="bar" aria-hidden="true">
        <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      </span>
      <span className="bar-value">{value}</span>
    </li>
  )
}

function AllTime({ totals, genres, binges }) {
  const [type, setType] = useState('Movie')
  const mine = genres
    .filter((g) => g.media_type === type)
    .sort((a, b) => b.avg_rating - a.avg_rating || b.total_rated - a.total_rated)
  const ranked = mine.filter((g) => g.total_rated >= MIN_RATED)
  const few = mine.filter((g) => g.total_rated < MIN_RATED)
  const days = [...binges].sort((a, b) => dayIndex(a.day_short) - dayIndex(b.day_short))
  const mostBinges = Math.max(1, ...days.map((d) => Number(d.binge_count)))

  return (
    <>
      <h2 className="section-title">Logged totals</h2>
      {totals.map((t) => (
        <div key={t.media_type}>
          <h3 className="sub-title">{t.media_type}</h3>
          <dl className="figures">
            <Figure label="Different titles" value={t.unique_watch ?? 0} />
            <Figure label="Watches logged" value={t.total_logged ?? 0} />
            <Figure label="Rewatches" value={t.rewatches ?? 0} />
            <Figure label="Hours watched" value={t.hours ?? 0} note="finished watches" />
          </dl>
        </div>
      ))}

      <h2 className="section-title">Favorite genres</h2>
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'Movie', label: 'Movies' },
          { id: 'Series', label: 'Series' },
        ]}
      />
      <p className="note">
        Average first-watch rating out of 10, with the number rated. Genres need at
        least {MIN_RATED} ratings to be ranked.
      </p>
      {ranked.length === 0 && <p className="note">Not enough ratings yet.</p>}
      <ul className="bars">
        {ranked.map((g) => (
          <Bar
            key={g.genre}
            label={g.genre}
            percent={g.avg_rating * 10}
            value={`${Number(g.avg_rating).toFixed(1)} (${g.total_rated})`}
          />
        ))}
      </ul>
      {few.length > 0 && (
        <p className="note">
          Too few to rank: {few.map((g) => `${g.genre} (${g.total_rated})`).join(', ')}
        </p>
      )}

      <h2 className="section-title">Binge habits</h2>
      <p className="note">The days you started seasons logged as Binge.</p>
      {days.length === 0 && <p className="note">No binges logged yet.</p>}
      <ul className="bars">
        {days.map((d) => (
          <Bar
            key={d.day_short}
            label={d.day_short}
            percent={(Number(d.binge_count) / mostBinges) * 100}
            value={`${d.binge_count} (${Math.round(d.share_pct)}%)`}
          />
        ))}
      </ul>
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
  }, [visited])

  return (
    <section>
      <div className="screen-head">
        <h1 className="sr-only">Stats</h1>
        <Toggle
          view={view}
          onChange={setView}
          options={[
            { id: 'all', label: 'All time' },
            { id: 'year', label: 'Year in review' },
            { id: 'top', label: 'Top rated' },
          ]}
        />
      </div>

      {open && <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />}

      {error && <p className="note note-error">{error}</p>}
      {!error && !data && <p className="note">Loading...</p>}

      {data && view === 'all' && <AllTime {...data} />}
      {data && view === 'year' && (
        <YearReview
          watches={data.watches}
          minutes={data.minutes}
          titles={titles}
          onOpen={setOpen}
        />
      )}
      {data && view === 'top' && (
        <TopRated watches={data.watches} titles={titles} onOpen={setOpen} />
      )}
    </section>
  )
}

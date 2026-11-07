import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRuntime, formatDate, statusClass } from '../format'

function SeriesRow({ item }) {
  const meta = [item.year_released, item.country, item.platform]
    .filter(Boolean)
    .join(' \u2022 ')

  // The bar is only drawn when the season has an episode count
  const hasBar = item.season_percent_complete !== null
  const percent = hasBar
    ? Math.min(100, Math.max(0, Number(item.season_percent_complete)))
    : 0

  const started = [
    item.start_date ? `Started ${formatDate(item.start_date)}` : null,
    item.device,
  ]
    .filter(Boolean)
    .join(' \u2022 ')

  return (
    <li className="card">
      <div className="card-top">
        <h2 className="card-title">{item.title}</h2>
        <span className={statusClass(item.watch_status)}>
          {item.watch_status}
        </span>
      </div>
      <p className="meta">{meta}</p>
      <p className="detail">
        Season {item.season_no} {'\u2022'} {item.episodes_watched} of{' '}
        {item.season_episodes} episodes
        {hasBar ? ` \u2022 ${Math.round(percent)}%` : ''}
      </p>
      {hasBar && (
        <div className="bar">
          <div className="bar-fill" style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="detail">{started}</p>
      {item.is_rewatch && <p className="tag">Rewatch</p>}
    </li>
  )
}

function MovieRow({ item }) {
  const meta = [
    item.year_released,
    item.country,
    formatRuntime(item.runtime_mins),
  ]
    .filter(Boolean)
    .join(' \u2022 ')

  const started = [
    item.start_date ? `Started ${formatDate(item.start_date)}` : null,
    item.device,
  ]
    .filter(Boolean)
    .join(' \u2022 ')

  return (
    <li className="card">
      <div className="card-top">
        <h2 className="card-title">{item.title}</h2>
        <span className={statusClass('Ongoing')}>Ongoing</span>
      </div>
      <p className="meta">{meta}</p>
      <p className="detail">{started}</p>
      {item.is_rewatch && <p className="tag">Rewatch</p>}
    </li>
  )
}

export default function Now() {
  const [series, setSeries] = useState([])
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Runs once when the app opens: asks Supabase for both lists
  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [seriesRes, moviesRes] = await Promise.all([
        supabase.from('now_watching_series').select('*'),
        supabase.from('now_watching_movies').select('*'),
      ])
      const failed = seriesRes.error || moviesRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setSeries(seriesRes.data)
        setMovies(moviesRes.data)
      }
      setLoading(false)
    }
    load()
  }, [])

  return (
    <section>
      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          <h2 className="section-title">Series ({series.length})</h2>
          {series.length === 0 ? (
            <p className="note">No season in progress.</p>
          ) : (
            <ul className="list">
              {series.map((item) => (
                <SeriesRow key={item.log_id} item={item} />
              ))}
            </ul>
          )}

          <h2 className="section-title">Movies ({movies.length})</h2>
          {movies.length === 0 ? (
            <p className="note">No movie in progress.</p>
          ) : (
            <ul className="list">
              {movies.map((item) => (
                <MovieRow key={item.log_id} item={item} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRuntime, formatDate, statusClass } from '../format'
import { PosterButton } from '../Poster'
import TitleDetails from '../TitleDetails'

// One block per episode. Long seasons wrap onto more rows.
function Episodes({ watched, total }) {
  const count = Number(total)
  if (!Number.isInteger(count) || count <= 0) return null
  const done = Math.min(count, Math.max(0, Number(watched) || 0))

  return (
    <div
      className={count > 24 ? 'episodes episodes-long' : 'episodes'}
      style={{ '--count': count }}
      role="img"
      aria-label={`${done} of ${count} episodes watched`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={i < done ? 'episode done' : 'episode'} />
      ))}
    </div>
  )
}

function startedText(item) {
  return [
    item.start_date ? `Started ${formatDate(item.start_date)}` : null,
    item.device,
    item.is_rewatch ? 'Rewatch' : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')
}

function SeriesRow({ item, onOpen }) {
  const meta = [item.year_released, item.country, item.platform]
    .filter(Boolean)
    .join(' \u00b7 ')

  return (
    <li className="now-card">
      <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
      <div className="now-info">
        <div>
          <div className="card-top">
            <h3 className="now-title">{item.title}</h3>
            {item.watch_status !== 'Ongoing' && (
              <span className={statusClass(item.watch_status)}>
                {item.watch_status}
              </span>
            )}
          </div>
          <p className="meta">{meta}</p>
          <p className="detail">{startedText(item)}</p>
        </div>
        <div>
          <p className="progress">
            Season {item.season_no} {'\u00b7'}{' '}
            <span className="progress-count">
              {item.episodes_watched} of {item.season_episodes ?? '?'} episodes
            </span>
          </p>
          <Episodes watched={item.episodes_watched} total={item.season_episodes} />
        </div>
      </div>
    </li>
  )
}

function MovieRow({ item, onOpen }) {
  const meta = [
    item.year_released,
    item.country,
    formatRuntime(item.runtime_mins),
  ]
    .filter(Boolean)
    .join(' \u00b7 ')

  return (
    <li className="now-card">
      <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
      <div className="now-info">
        <div>
          <h3 className="now-title">{item.title}</h3>
          <p className="meta">{meta}</p>
          <p className="detail">{startedText(item)}</p>
        </div>
      </div>
    </li>
  )
}

export default function Now() {
  const [series, setSeries] = useState([])
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)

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
      <h1 className="screen-title">Now watching</h1>
      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}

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
                <SeriesRow
                  key={item.log_id}
                  item={item}
                  onOpen={() => setOpen({ type: 'series', code: item.series_code })}
                />
              ))}
            </ul>
          )}

          <h2 className="section-title">Movies ({movies.length})</h2>
          {movies.length === 0 ? (
            <p className="note">No movie in progress.</p>
          ) : (
            <ul className="list">
              {movies.map((item) => (
                <MovieRow
                  key={item.log_id}
                  item={item}
                  onOpen={() => setOpen({ type: 'movie', code: item.movie_code })}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
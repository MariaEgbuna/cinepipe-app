import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  formatRating,
  formatChange,
  changeClass,
  statusClass,
} from '../format'

// old rating -> new rating, with the change next to it
function Compare({ oldRating, newRating, change }) {
  const changeText = formatChange(change)
  return (
    <div className="compare">
      <span className="rating">{formatRating(oldRating)}</span>
      <span className="arrow">{'\u2192'}</span>
      <span className="rating">{formatRating(newRating)}</span>
      {changeText && <span className={changeClass(change)}>{changeText}</span>}
    </div>
  )
}

// One movie rewatch
function MovieRewatch({ item }) {
  return (
    <li className="card">
      <div className="card-top">
        <h2 className="card-title">{item.title}</h2>
        <span className={statusClass(item.verdict)}>{item.verdict}</span>
      </div>
      <p className="meta">
        {item.year_released} {'\u2022'} Rewatch {item.rewatch_no}
      </p>
      <Compare
        oldRating={item.old_rating}
        newRating={item.new_rating}
        change={item.change}
      />
      <p className="detail">Compared with {item.old_watch}</p>
    </li>
  )
}

// One series, with its seasons shown when tapped
function SeriesRewatch({ item, seasons }) {
  const [open, setOpen] = useState(false)

  return (
    <li className="card">
      <button
        className="card-head"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="card-top">
          <span className="card-title">{item.title}</span>
          <span className={statusClass(item.verdict)}>{item.verdict}</span>
        </span>
        <span className="meta">
          {item.seasons_compared}{' '}
          {Number(item.seasons_compared) === 1 ? 'season' : 'seasons'} compared
          {' \u2022 '}
          {open ? 'Hide seasons' : 'Show seasons'}
        </span>
        <Compare
          oldRating={item.old_avg}
          newRating={item.new_avg}
          change={item.change}
        />
      </button>

      {open && (
        <ul className="sub">
          {seasons.map((s, i) => (
            <li key={`${s.season_no}-${s.rewatch}-${i}`} className="sub-row">
              <div className="card-top">
                <span className="sub-title">
                  Season {s.season_no} {'\u2022'} {s.rewatch}
                </span>
                <span className={statusClass(s.verdict)}>{s.verdict}</span>
              </div>
              <Compare
                oldRating={s.old_rating}
                newRating={s.new_rating}
                change={s.change}
              />
              <p className="detail">Compared with {s.old_watch}</p>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export default function Rewatch() {
  const [view, setView] = useState('movies')
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [seasons, setSeasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Runs once when the app opens: asks Supabase for all three lists
  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [moviesRes, seriesRes, seasonsRes] = await Promise.all([
        supabase.from('rewatch_movies').select('*'),
        supabase.from('rewatch_series').select('*'),
        supabase.from('rewatch_seasons').select('*'),
      ])
      const failed = moviesRes.error || seriesRes.error || seasonsRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setMovies(moviesRes.data)
        setSeries(seriesRes.data)
        setSeasons(seasonsRes.data)
      }
      setLoading(false)
    }
    load()
  }, [])

  return (
    <section>
      <div className="toggle">
        <button
          className={view === 'movies' ? 'toggle-btn active' : 'toggle-btn'}
          onClick={() => setView('movies')}
        >
          Movies ({movies.length})
        </button>
        <button
          className={view === 'series' ? 'toggle-btn active' : 'toggle-btn'}
          onClick={() => setView('series')}
        >
          Series ({series.length})
        </button>
      </div>

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && view === 'movies' && (
        movies.length === 0 ? (
          <p className="note">No movie rewatches yet.</p>
        ) : (
          <ul className="list">
            {movies.map((m) => (
              <MovieRewatch key={`${m.movie_code}-${m.rewatch_no}`} item={m} />
            ))}
          </ul>
        )
      )}

      {!loading && !error && view === 'series' && (
        series.length === 0 ? (
          <p className="note">No series rewatches yet.</p>
        ) : (
          <ul className="list">
            {series.map((s) => (
              <SeriesRewatch
                key={s.series_code}
                item={s}
                seasons={seasons.filter((x) => x.series_code === s.series_code)}
              />
            ))}
          </ul>
        )
      )}
    </section>
  )
}
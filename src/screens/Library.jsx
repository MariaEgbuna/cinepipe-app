import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRuntime, statusClass } from '../format'

// One movie on the list
function MovieCard({ movie }) {
  const meta = [
    movie.year_released,
    movie.country,
    formatRuntime(movie.runtime_mins),
  ]
    .filter(Boolean)
    .join(' \u2022 ')

  return (
    <li className="card">
      <div className="card-top">
        <h2 className="card-title">{movie.title}</h2>
        <span className={statusClass(movie.watch_status)}>
          {movie.watch_status}
        </span>
      </div>
      <p className="meta">{meta}</p>
      {movie.director && <p className="detail">Directed by {movie.director}</p>}
      {movie.genres && movie.genres.length > 0 && (
        <p className="detail">{movie.genres.join(' \u00b7 ')}</p>
      )}
      {movie.seen_before_logging && <p className="tag">Seen before logging</p>}
    </li>
  )
}

// One series on the list
function SeriesCard({ show }) {
  const meta = [show.year_released, show.country, show.platform]
    .filter(Boolean)
    .join(' \u2022 ')

  return (
    <li className="card">
      <div className="card-top">
        <h2 className="card-title">{show.title}</h2>
        <span className={statusClass(show.watch_status)}>
          {show.watch_status}
        </span>
      </div>
      <p className="meta">{meta}</p>
      <p className="detail">
        Seasons watched {show.progress}
        {show.show_status ? ` \u2022 ${show.show_status}` : ''}
      </p>
      {show.genres && show.genres.length > 0 && (
        <p className="detail">{show.genres.join(' \u00b7 ')}</p>
      )}
    </li>
  )
}

export default function Library() {
  const [view, setView] = useState('movies')
  const [search, setSearch] = useState('')
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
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
      const [moviesRes, seriesRes] = await Promise.all([
        supabase.from('library_movies').select('*').order('title'),
        supabase.from('library_series').select('*').order('title'),
      ])
      const failed = moviesRes.error || seriesRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setMovies(moviesRes.data)
        setSeries(seriesRes.data)
      }
      setLoading(false)
    }
    load()
  }, [])

  // Filter the list by what is typed in the search box
  const items = view === 'movies' ? movies : series
  const term = search.trim().toLowerCase()
  const shown = term
    ? items.filter((item) => item.title.toLowerCase().includes(term))
    : items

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

      <input
        className="search"
        type="search"
        placeholder="Search by title"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          <p className="note">
            {shown.length} {view === 'movies' ? 'movies' : 'series'}
          </p>
          <ul className="list">
            {view === 'movies'
              ? shown.map((m) => <MovieCard key={m.movie_code} movie={m} />)
              : shown.map((s) => <SeriesCard key={s.series_code} show={s} />)}
          </ul>
        </>
      )}
    </section>
  )
}
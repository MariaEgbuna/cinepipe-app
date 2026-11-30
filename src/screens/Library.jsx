import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRuntime, statusClass } from '../format'
import Poster from '../Poster'
import Toggle from '../Toggle'

// Details of the poster you selected. It stays in view while you scroll.
function Details({ item, isMovie, onClose }) {
  const meta = [
    item.year_released,
    item.country,
    isMovie ? formatRuntime(item.runtime_mins) : item.platform,
    isMovie && item.director ? `Directed by ${item.director}` : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')

  const extra = [
    !isMovie ? `Seasons watched ${item.progress}` : null,
    !isMovie ? item.show_status : null,
    item.genres?.join(', '),
    item.seen_before_logging ? 'Seen before logging' : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ')

  return (
    <section className="panel" aria-label="Selected title" aria-live="polite">
      <div className="panel-text">
        <h2 className="panel-title">{item.title}</h2>
        <p className="meta">{meta}</p>
        <p className="detail">{extra}</p>
      </div>
      <div className="panel-side">
        <span className={statusClass(item.watch_status)}>
          {item.watch_status}
        </span>
        <button type="button" className="close" onClick={onClose}>
          Close
        </button>
      </div>
    </section>
  )
}

function Tile({ item, selected, onSelect }) {
  return (
    <li>
      <button
        type="button"
        className="tile"
        aria-pressed={selected}
        onClick={onSelect}
      >
        <Poster path={item.poster_path} title={item.title} />
        <span className="tile-title">{item.title}</span>
        <span className="tile-sub">
          {[item.year_released, item.watch_status].filter(Boolean).join(' \u00b7 ')}
        </span>
      </button>
    </li>
  )
}

export default function Library() {
  const [view, setView] = useState('movies')
  const [search, setSearch] = useState('')
  const [selectedCode, setSelectedCode] = useState(null)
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

  const codeKey = view === 'movies' ? 'movie_code' : 'series_code'
  const selected = shown.find((item) => item[codeKey] === selectedCode)

  return (
    <section>
      <div className="screen-head">
        <h1 className="screen-title">Library</h1>
        <div className="controls">
          <Toggle
            view={view}
            onChange={setView}
            movies={movies.length}
            series={series.length}
          />
          <input
            className="search"
            type="search"
            aria-label="Search by title"
            placeholder="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          {selected && (
            <Details
              item={selected}
              isMovie={view === 'movies'}
              onClose={() => setSelectedCode(null)}
            />
          )}
          <p className="note">
            {shown.length} {view === 'movies' ? 'movies' : 'series'}
          </p>
          <ul className="grid">
            {shown.map((item) => (
              <Tile
                key={item[codeKey]}
                item={item}
                selected={item[codeKey] === selectedCode}
                onSelect={() => setSelectedCode(item[codeKey])}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

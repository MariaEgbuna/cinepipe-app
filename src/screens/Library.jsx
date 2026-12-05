import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Poster from '../Poster'
import Toggle from '../Toggle'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import LibraryFilters from '../LibraryFilters'
import { NO_FILTERS, filterOptions, filterItems, sortItems } from '../libraryData'
import { statusLabel } from '../format'

function Tile({ item, isMovie, onSelect }) {
  const status = statusLabel(item.watch_status, isMovie)
  return (
    <li>
      <button
        type="button"
        className="tile"
        aria-haspopup="dialog"
        onClick={onSelect}
      >
        <Poster path={item.poster_path} title={item.title} />
        <span className="tile-title">{item.title}</span>
        <span className="tile-sub">
          {item.year_released}
          {item.year_released && status && ' \u00b7 '}
          {/* nowrap: the status moves to the next line whole, never splits */}
          {status && <span className="tile-status">{status}</span>}
        </span>
      </button>
    </li>
  )
}

export default function Library() {
  const [view, setView] = useState('movies')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSort] = useState('title')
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
        supabase
          .from('library_movies')
          .select('movie_code, title, year_released, genres, watch_status, poster_path')
          .order('title'),
        supabase
          .from('library_series')
          .select('series_code, title, year_released, genres, watch_status, poster_path')
          .order('title'),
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

  // Movies and series have different genres and statuses,
  // so switching between them clears the filters
  function changeView(next) {
    setView(next)
    setFilters(NO_FILTERS)
  }

  // The search box and filters narrow the list, then it is sorted
  const items = view === 'movies' ? movies : series
  const shown = sortItems(filterItems(items, filters, search), sort)
  const narrowed = shown.length !== items.length

  const codeKey = view === 'movies' ? 'movie_code' : 'series_code'
  const pages = usePages(
    shown,
    [view, search.trim().toLowerCase(), ...Object.values(filters), sort].join('|'),
  )

  return (
    <section className="library">
      <h1 className="sr-only">Library</h1>
      <LibraryFilters
        search={search}
        onSearch={setSearch}
        options={filterOptions(items, view === 'movies')}
        isMovie={view === 'movies'}
        filters={filters}
        sort={sort}
        onFilters={setFilters}
        onSort={setSort}
        onClear={() => setFilters(NO_FILTERS)}
      />
      <div className="library-row">
        <Toggle
          view={view}
          onChange={changeView}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
        />
        {!loading && !error && (
          <p className="library-count" aria-live="polite">
            {narrowed ? `${shown.length} of ${items.length}` : items.length}{' '}
            {view === 'movies' ? 'movies' : 'series'}
          </p>
        )}
      </div>

      {selectedCode && (
        <TitleDetails
          key={selectedCode}
          type={view === 'movies' ? 'movie' : 'series'}
          code={selectedCode}
          onClose={() => setSelectedCode(null)}
        />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          {narrowed && shown.length === 0 && (
            <p className="note">Nothing matches. Try changing the search or filters.</p>
          )}
          <ul className="grid">
            {pages.pageItems.map((item) => (
              <Tile
                key={item[codeKey]}
                item={item}
                isMovie={view === 'movies'}
                onSelect={() => setSelectedCode(item[codeKey])}
              />
            ))}
          </ul>
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}
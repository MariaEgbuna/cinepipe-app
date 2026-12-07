import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { PosterButton } from '../Poster'
import Toggle from '../Toggle'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import LibraryFilters from '../LibraryFilters'
import { NO_FILTERS, filterOptions, filterItems, sortItems } from '../libraryData'
import { statusLabel } from '../format'
import LogSheet from '../LogSheet'
import SeriesSheet from '../SeriesSheet'
import { useWatchChanges } from '../logWatch'

// Movies you have seen (or seen before logging) are watched again, not logged
const SEEN = ['Finished', 'Pre-Watched']

// The small + (or play, for a movie in progress) over a poster
function LogButton({ item, isMovie, onLog }) {
  const ongoing = isMovie
    ? item.watch_status === 'Ongoing'
    : ['Watching', 'Rewatching'].includes(item.watch_status)
  const label = ongoing
    ? isMovie
      ? `Finish or drop ${item.title}`
      : `Update progress for ${item.title}`
    : isMovie && SEEN.includes(item.watch_status)
      ? `Watch ${item.title} again`
      : `Log ${item.title}`
  return (
    <button type="button" className="log-fab" aria-label={label} onClick={onLog}>
      <span>
        {ongoing ? (
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 4l13 8-13 8z" />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        )}
      </span>
    </button>
  )
}

function Tile({ item, isMovie, onSelect, onLog }) {
  const status = statusLabel(item.watch_status, isMovie)
  return (
    <li>
      <div className="tile-wrap">
        <PosterButton path={item.poster_path} title={item.title} onClick={onSelect} />
        <LogButton item={item} isMovie={isMovie} onLog={onLog} />
      </div>
      <button
        type="button"
        className="tile"
        aria-haspopup="dialog"
        onClick={onSelect}
      >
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
  const [sheet, setSheet] = useState(null)
  const changes = useWatchChanges()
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
          .select(
            'series_code, title, year_released, genres, watch_status, total_seasons, poster_path',
          )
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
  }, [changes])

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

  // The + (or play) button over a poster
  function openSheet(item) {
    if (view === 'series') {
      setSheet({
        series: {
          code: item.series_code,
          title: item.title,
          year: item.year_released,
          seasons: item.total_seasons,
        },
        kind: ['Watching', 'Rewatching'].includes(item.watch_status) ? 'progress' : 'pick',
      })
    } else {
      setSheet({
        movie: { code: item.movie_code, title: item.title, year: item.year_released },
        kind: item.watch_status === 'Ongoing' ? 'ongoing' : 'log',
        rewatch: SEEN.includes(item.watch_status),
      })
    }
  }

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

      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}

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
                onLog={() => openSheet(item)}
              />
            ))}
          </ul>
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}
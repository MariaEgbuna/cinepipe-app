import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Toggle from '../Toggle'
import Pager from '../Pager'
import PosterGrid from '../PosterGrid'
import TitleDetails from '../TitleDetails'
import { SearchRow, FilterSheet } from '../Filters'
import { usePages } from '../usePages'
import {
  NO_FILTERS,
  SORTS,
  choices,
  filterOptions,
  filterItems,
  sortItems,
} from '../libraryData'
import { statusLabel } from '../format'
import { useWatchChanges } from '../logWatch'

// Not watched yet: these get a dashed edge
const UNSEEN = ['Pending', 'Not Started']

export default function Library() {
  const [view, setView] = useState('movies')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSort] = useState('title')
  const [choosing, setChoosing] = useState(false)
  const [selectedCode, setSelectedCode] = useState(null)
  const changes = useWatchChanges()
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Runs when the app opens, and again after a watch is logged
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
  }, [changes])

  // Movies and series have different genres and statuses,
  // so switching between them clears the filters
  function changeView(next) {
    setView(next)
    setFilters(NO_FILTERS)
  }

  // The search box and filters narrow the list, then it is sorted
  const isMovie = view === 'movies'
  const items = isMovie ? movies : series
  const shown = sortItems(filterItems(items, filters, search), sort)
  const narrowed = shown.length !== items.length
  const pages = usePages(
    shown,
    [view, search.trim().toLowerCase(), ...Object.values(filters), sort].join('|'),
  )

  const options = filterOptions(items, isMovie)
  const set = (name) => (value) => setFilters({ ...filters, [name]: value })
  const fields = [
    {
      label: 'Status',
      value: filters.status,
      onChange: set('status'),
      choices: choices('Any status', options.statuses, (v) => statusLabel(v, isMovie)),
    },
    {
      label: 'Genre',
      value: filters.genre,
      onChange: set('genre'),
      choices: choices('All genres', options.genres),
    },
    {
      label: 'Year',
      value: filters.year,
      onChange: set('year'),
      choices: choices('All years', options.years),
    },
    { label: 'Sort by', value: sort, onChange: setSort, choices: SORTS },
  ]

  return (
    <section className="library">
      <h1 className="sr-only">Library</h1>
      <SearchRow
        search={search}
        onSearch={setSearch}
        placeholder={loading ? 'Search' : `Search ${items.length} ${view}`}
        filtered={Object.values(filters).some(Boolean)}
        onFilter={() => setChoosing(true)}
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
            {narrowed
              ? `${shown.length} of ${items.length}`
              : SORTS.find((s) => s.id === sort).short}
          </p>
        )}
      </div>

      {choosing && (
        <FilterSheet
          fields={fields}
          onClear={() => {
            setFilters(NO_FILTERS)
            setSort('title')
          }}
          onClose={() => setChoosing(false)}
        />
      )}

      {selectedCode && (
        <TitleDetails
          key={selectedCode}
          type={isMovie ? 'movie' : 'series'}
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
          <PosterGrid
            items={pages.pageItems}
            codeKey={isMovie ? 'movie_code' : 'series_code'}
            sub={(item) => item.year_released}
            unseen={(item) => UNSEEN.includes(item.watch_status)}
            onSelect={setSelectedCode}
          />
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}

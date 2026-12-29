import { useOwner } from '../owner'
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Toggle from '../Toggle'
import Pager from '../Pager'
import PosterGrid, { DotKey } from '../PosterGrid'
import TitleDetails from '../TitleDetails'
import { AppliedFilters, FilterButton, FilterMenu, FilterSheet } from '../Filters'
import Icon from '../Icon'
import { usePages, PAGE_SIZE } from '../usePages'
import {
  NO_FILTERS,
  SORTS,
  choices,
  countryName,
  filterOptions,
  filterItems,
  sortItems,
} from '../libraryData'
import { statusLabel, statusTone } from '../format'
import { useWatchChanges } from '../logWatch'
import Lists from './Lists'
import { fetchLibrary } from '../fetchAll'

// The sort is remembered on this device
const SORT_KEY = 'cinepipe-library-sort'

function savedSort() {
  try {
    const saved = localStorage.getItem(SORT_KEY)
    return SORTS.some((s) => s.id === saved) ? saved : 'title'
  } catch {
    return 'title'
  }
}

export default function Library({ onSearch, onAdd }) {
  const isOwner = useOwner()
  const [view, setView] = useState('movies')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSort] = useState(savedSort)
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
      const columns = 'title, year_released, country, genres, poster_path'
      const [moviesRes, seriesRes] = await Promise.all([
        isOwner
          ? fetchLibrary('library_movies', `movie_code, ${columns}, watch_status`)
          : fetchLibrary('guest_movies', `movie_code, ${columns}`),
        isOwner
          ? fetchLibrary('library_series', `series_code, ${columns}, watch_status, progress`)
          : fetchLibrary('guest_series', `series_code, ${columns}`),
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
  }, [changes, isOwner])

  function changeSort(next) {
    setSort(next)
    try {
      localStorage.setItem(SORT_KEY, next)
    } catch {
      // storage can be blocked
    }
  }

  // Movies and series have different genres and statuses,
  // so switching between them clears the filters
  function changeView(next) {
    setView(next)
    setSelectedCode(null)
    setFilters(NO_FILTERS)
  }

  // The filters narrow the list, then it is sorted
  const inLists = view === 'lists'
  const isMovie = view === 'movies'
  const items = isMovie ? movies : series
  const shown = sortItems(filterItems(items, filters), sort)
  const narrowed = shown.length !== items.length
  const pages = usePages(
    shown,
    [view, ...Object.values(filters), sort].join('|'),
  )

  const options = filterOptions(items, isMovie)
  // the Lists tab has no filters, so these only matter for Movies and Series
  const set = (name) => (value) => setFilters((now) => ({ ...now, [name]: value }))
  // statuses show what is being watched, so visitors have no status filter
  const statusField = {
    label: 'Status',
    value: filters.status,
    onChange: set('status'),
    choices: choices('Any status', options.statuses, (v) => statusLabel(v, isMovie)),
  }
  const fields = [
    ...(isOwner ? [statusField] : []),
    {
      label: 'Genre',
      value: filters.genre,
      onChange: set('genre'),
      choices: choices('All genres', options.genres),
    },
    {
      label: 'Country',
      value: filters.country,
      onChange: set('country'),
      choices: choices('All countries', options.countries, countryName),
    },
    {
      label: 'Year',
      value: filters.year,
      onChange: set('year'),
      choices: choices('All years', options.years),
    },
    { label: 'Sort by', value: sort, onChange: changeSort, choices: SORTS },
  ]

  const sortName = SORTS.find((s) => s.id === sort).short
  const kind = isMovie ? 'movies' : 'series'

  return (
    <section className="library">
      <h1 className="sr-only">Library</h1>
      <div className="library-row">
        <Toggle
          view={view}
          onChange={changeView}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
            ...(isOwner ? [{ id: 'lists', label: 'Lists' }] : []),
          ]}
          segmented
        />
        {!inLists && <FilterMenu fields={fields} onClear={() => setFilters(NO_FILTERS)} />}
        {!inLists && (
          <div className="library-tools">
            <button type="button" className="icon-button" aria-label="Search" onClick={onSearch}>
              <Icon name="search" size={18} />
            </button>
            <FilterButton
              filtered={Object.values(filters).some(Boolean)}
              onClick={() => setChoosing(true)}
            />
            {isOwner && (
              <button
                type="button"
                className="icon-button add-button"
                aria-label="Add to library"
                onClick={onAdd}
              >
                <Icon name="plus" size={20} />
              </button>
            )}
          </div>
        )}
        {!loading && !error && !inLists && (
          <p className="library-count" aria-live="polite">
            {narrowed ? `${shown.length} of ${items.length}` : `${items.length} ${kind}`}
            {/* wider screens show the sorting on its chip */}
            <span className="library-count-sort">
              {' \u00b7 '}
              {sortName}
            </span>
          </p>
        )}
        {!inLists && <AppliedFilters fields={fields} />}
      </div>

      {choosing && (
        <FilterSheet
          fields={fields}
          onClear={() => {
            setFilters(NO_FILTERS)
            changeSort('title')
          }}
          onClose={() => setChoosing(false)}
        />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && inLists && (
        <Lists movies={movies} series={series} />
      )}

      {!loading && !error && !inLists && (
        <div className={selectedCode ? 'library-layout with-panel' : 'library-layout'}>
          <div className="library-main">
            {narrowed && shown.length === 0 && (
              <p className="note">Nothing matches the filters.</p>
            )}
            <PosterGrid
              items={pages.pageItems}
              codeKey={isMovie ? 'movie_code' : 'series_code'}
              sub={(item) =>
                [
                  item.year_released,
                  // a series part way through shows how far, like "2 of 5"
                  isOwner && item.watch_status === 'Pending' && item.progress?.replace(' / ', ' of '),
                ]
                  .filter(Boolean)
                  .join(' \u00b7 ')
              }
              tone={isOwner ? (item) => statusTone(item.watch_status, isMovie) : undefined}
              selected={selectedCode}
              onSelect={setSelectedCode}
              panel
              blanks={pages.total > 1 ? PAGE_SIZE - pages.pageItems.length : 0}
            />
            <div className="grid-foot">
              {isOwner && <DotKey />}
              <Pager {...pages} />
            </div>
          </div>
          {selectedCode && (
            <TitleDetails
              key={selectedCode}
              type={isMovie ? 'movie' : 'series'}
              code={selectedCode}
              panel
              onClose={() => setSelectedCode(null)}
            />
          )}
        </div>
      )}
    </section>
  )
}
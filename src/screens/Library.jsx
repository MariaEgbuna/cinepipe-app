import { useOwner } from '../owner'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Toggle from '../Toggle'
import Pager from '../Pager'
import PosterGrid, { DotKey } from '../PosterGrid'
import TitleDetails from '../TitleDetails'
import { FilterButton, FilterChips, FilterSheet } from '../Filters'
import Icon from '../Icon'
import { usePages } from '../usePages'
import {
  NO_FILTERS,
  SORTS,
  choices,
  filterOptions,
  filterItems,
  sortItems,
} from '../libraryData'
import { statusLabel, statusTone } from '../format'
import { useWatchChanges } from '../logWatch'
import Lists from './Lists'

export default function Library({ onSearch, onAdd }) {
  const isOwner = useOwner()
  const [view, setView] = useState('movies')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSort] = useState('title')
  const [choosing, setChoosing] = useState(false)
  // the Lists tab: its New list button lives in this top row
  const [makingList, setMakingList] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const onListOpen = useCallback((open) => setListOpen(open), [])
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
          .select('series_code, title, year_released, genres, watch_status, progress, poster_path')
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
            { id: 'lists', label: 'Lists' },
          ]}
          segmented
        />
        {!inLists && <FilterChips fields={fields} />}
        {inLists && isOwner && !listOpen && (
          <button
            type="button"
            className="log-btn log-btn-quiet library-newlist"
            aria-expanded={makingList}
            onClick={() => setMakingList(!makingList)}
          >
            + New list
          </button>
        )}
        <div className="library-tools">
          <button type="button" className="icon-button" aria-label="Search" onClick={onSearch}>
            <Icon name="search" size={18} />
          </button>
          {!inLists && (
            <FilterButton
              filtered={Object.values(filters).some(Boolean)}
              onClick={() => setChoosing(true)}
            />
          )}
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
        {!loading && !error && !inLists && (
          <p className="library-count" aria-live="polite">
            {narrowed ? `${shown.length} of ${items.length}` : `${items.length} ${kind}`}
            {' \u00b7 '}
            {sortName}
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

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && inLists && (
        <Lists
          movies={movies}
          series={series}
          making={makingList}
          onMade={() => setMakingList(false)}
          onOpenChange={onListOpen}
        />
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
                  item.watch_status === 'Pending' && item.progress?.replace(' / ', ' of '),
                ]
                  .filter(Boolean)
                  .join(' \u00b7 ')
              }
              tone={(item) => statusTone(item.watch_status, isMovie)}
              selected={selectedCode}
              onSelect={setSelectedCode}
              panel
            />
            <div className="grid-foot">
              <DotKey />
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
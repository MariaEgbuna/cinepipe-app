import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import Toggle from '../Toggle'
import Pager from '../Pager'
import PosterGrid from '../PosterGrid'
import TitleDetails from '../TitleDetails'
import DailyPick from '../DailyPick'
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

// Which series to show
const GROUPS = [
  { id: 'Not Started', label: 'Not started' },
  { id: 'Pending', label: 'Catch up' },
]

// Things you haven't started: movies marked Pending, and series marked
// Not Started. "Catch up" are series you're partway through.
export default function Watchlist({ active }) {
  const [view, setView] = useState('movies')
  const [group, setGroup] = useState('Not Started')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSort] = useState('title')
  const [choosing, setChoosing] = useState(false)
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // the title whose details are open: { type, code }
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()

  if (active && !visited) setVisited(true)

  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [moviesRes, seriesRes] = await Promise.all([
        supabase
          .from('library_movies')
          .select('movie_code, title, year_released, genres, poster_path')
          .eq('watch_status', 'Pending')
          .order('title'),
        supabase
          .from('library_series')
          .select(
            'series_code, title, year_released, genres, progress, watch_status, poster_path',
          )
          .in('watch_status', ['Not Started', 'Pending'])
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
  }, [visited, changes])

  const isMovies = view === 'movies'
  const catchUp = !isMovies && group === 'Pending'
  const items = isMovies ? movies : series.filter((s) => s.watch_status === group)
  const shown = sortItems(filterItems(items, filters, search), sort)
  const narrowed = shown.length !== items.length
  const filtered = catchUp || Object.values(filters).some(Boolean)
  const pages = usePages(
    shown,
    [view, group, search.trim().toLowerCase(), ...Object.values(filters), sort].join('|'),
  )

  const options = filterOptions(items, isMovies)
  const set = (name) => (value) => setFilters({ ...filters, [name]: value })
  // Each list has its own genres and years, so changing list clears them
  function changeGroup(next) {
    setGroup(next)
    setFilters(NO_FILTERS)
  }
  const fields = [
    ...(isMovies
      ? []
      : [{ label: 'Show', value: group, onChange: changeGroup, choices: GROUPS }]),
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

  const count = narrowed
    ? `${shown.length} of ${items.length}`
    : catchUp
      ? `${items.length} to catch up`
      : `${items.length} ${view}`

  return (
    <section className="library">
      <h1 className="sr-only">Watchlist</h1>
      {/* only above the plain first page, not over search or filter results */}
      <DailyPick
        active={active}
        hidden={pages.page !== 1 || filtered || search.trim() !== ''}
        onOpen={setOpen}
      />
      <SearchRow
        search={search}
        onSearch={setSearch}
        placeholder={loading ? 'Search' : `Search ${items.length} ${view}`}
        filtered={filtered}
        onFilter={() => setChoosing(true)}
      />
      <div className="library-row">
        <Toggle
          view={view}
          onChange={(next) => {
            setView(next)
            setFilters(NO_FILTERS)
          }}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
        />
        {!loading && !error && (
          <p className="library-count" aria-live="polite">
            {count}
          </p>
        )}
      </div>

      {choosing && (
        <FilterSheet
          fields={fields}
          onClear={() => {
            changeGroup('Not Started')
            setSort('title')
          }}
          onClose={() => setChoosing(false)}
        />
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          {shown.length === 0 && (
            <p className="note">
              {narrowed
                ? 'Nothing matches. Try changing the search or filters.'
                : 'Nothing waiting here.'}
            </p>
          )}
          <PosterGrid
            items={pages.pageItems}
            codeKey={isMovies ? 'movie_code' : 'series_code'}
            sub={(item) =>
              [item.year_released, catchUp && item.progress?.replace(' / ', ' of ')]
                .filter(Boolean)
                .join(' · ')
            }
            onSelect={(code) => setOpen({ type: isMovies ? 'movie' : 'series', code })}
          />
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}

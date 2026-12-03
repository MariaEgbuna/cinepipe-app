import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRating, formatChange } from '../format'
import { PosterButton } from '../Poster'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import Toggle from '../Toggle'
import {
  FILTERS,
  SORTS,
  filterItems,
  groupMovies,
  seriesItems,
  sortItems,
} from '../rewatchData'

// "7.3 → 8.3" on the left, "▲ +1.0" on the right
function Trail({ trail, change, outcome, dropped }) {
  const mark = outcome === 'up' ? '\u25B2 ' : outcome === 'down' ? '\u25BC ' : ''
  return (
    <span className="rw-trail">
      <span>
        {trail.map((rating, i) => (
          <span key={i}>
            {i > 0 && ' \u2192 '}
            <span className={i === trail.length - 1 ? 'rw-latest' : undefined}>
              {formatRating(rating)}
            </span>
          </span>
        ))}
      </span>
      <span className={`rw-change rw-${outcome}`}>
        {change !== null && `${mark}${formatChange(change)}`}
        {dropped && ' Dropped'}
      </span>
    </span>
  )
}

// One title. A movie opens its details; a series shows its seasons.
function Card({ item, seasons, onDetails }) {
  const [open, setOpen] = useState(false)
  const isSeries = Boolean(seasons)
  const count = isSeries ? item.seasons : item.rewatches
  const word = isSeries ? 'season' : 'rewatch'
  const plural = isSeries ? 'seasons' : 'rewatches'

  return (
    <li className="rw-card">
      <div className="rw-main">
        <PosterButton
          path={item.poster_path}
          title={item.title}
          onClick={onDetails}
        />
        <button
          type="button"
          className="rw-body"
          aria-expanded={isSeries ? open : undefined}
          onClick={isSeries ? () => setOpen(!open) : onDetails}
        >
          <span className="rw-title">{item.title}</span>
          <span className="rw-meta">
            {[item.year, `${count} ${count === 1 ? word : plural}`]
              .filter(Boolean)
              .join(' \u00b7 ')}
            {isSeries && (open ? ' \u25B4' : ' \u25BE')}
          </span>
          <Trail {...item} />
        </button>
      </div>

      {open && (
        <ul className="rw-seasons">
          {seasons.map((s, i) => (
            <li key={`${s.season_no}-${s.rewatch}-${i}`}>
              <span className="rw-meta">
                Season {s.season_no} {'\u00b7'} {s.rewatch} {'\u00b7'} compared with{' '}
                {s.old_watch}
              </span>
              <span>
                {formatRating(s.old_rating)} {'\u2192'} {formatRating(s.new_rating)}
              </span>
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
  const [detail, setDetail] = useState(null)
  const [filter, setFilter] = useState('changed')
  const [sort, setSort] = useState('default')
  const [sorting, setSorting] = useState(false)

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

  const items = view === 'movies' ? groupMovies(movies) : seriesItems(series)
  const shown = sortItems(filterItems(items, filter), sort)
  const pages = usePages(shown, `${view}|${filter}|${sort}`)

  return (
    <section className="library rewatch">
      <h1 className="sr-only">Rewatch</h1>
      <div className="library-row">
        <Toggle
          view={view}
          onChange={setView}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
        />
        <button
          type="button"
          className="filters-icon"
          aria-label="Sort"
          aria-expanded={sorting}
          onClick={() => setSorting(!sorting)}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
          {sort !== 'default' && <span className="filters-dot" />}
        </button>
      </div>

      {sorting && <div className="filters-shade" onClick={() => setSorting(false)} />}
      <div
        className={sorting ? 'filters-panel open' : 'filters-panel'}
        onKeyDown={(e) => e.key === 'Escape' && setSorting(false)}
      >
        <label className="filter">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="filters-done" onClick={() => setSorting(false)}>
          Done
        </button>
      </div>

      <div className="rw-filters" role="group" aria-label="Filter by outcome">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={filter === f.id ? 'rw-pill active' : 'rw-pill'}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {detail && (
        <TitleDetails key={detail.code} {...detail} onClose={() => setDetail(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          {shown.length === 0 && <p className="note">Nothing here.</p>}
          <ul className="rw-list">
            {pages.pageItems.map((item) => (
              <Card
                key={`${view}-${item.code}`}
                item={item}
                seasons={
                  view === 'series'
                    ? seasons.filter((s) => s.series_code === item.code)
                    : undefined
                }
                onDetails={() =>
                  setDetail({
                    type: view === 'series' ? 'series' : 'movie',
                    code: item.code,
                  })
                }
              />
            ))}
          </ul>
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}
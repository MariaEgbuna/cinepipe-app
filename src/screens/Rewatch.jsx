import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import { formatRating, formatChange } from '../format'
import { PosterButton } from '../Poster'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import Toggle from '../Toggle'
import { FilterButton, FilterSheet } from '../Filters'
import {
  FILTERS,
  SORTS,
  filterItems,
  groupMovies,
  seriesItems,
  sortItems,
} from '../rewatchData'

// A line from 0 to 10: the ring is the first rating, the dot the latest
function Slider({ first, now }) {
  const at = (rating) => `${rating * 10}%`
  return (
    <span className="rw-slider" aria-hidden="true">
      <span
        className="rw-span"
        style={{ left: at(Math.min(first, now)), width: at(Math.abs(now - first)) }}
      />
      <span className="rw-dot" style={{ left: at(now) }} />
      <span className="rw-ring" style={{ left: at(first) }} />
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

  // the first and latest rating. With only one there is nothing to compare.
  const { trail, change, outcome, dropped } = item
  const first = trail[0]
  const now = trail.length > 1 ? trail.at(-1) : null

  return (
    <li className={`rw-card rw-${outcome}`}>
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
          <span className="rw-head">
            <span className="rw-title">{item.title}</span>
            <span className="rw-change">
              {[change !== null && formatChange(change), dropped && 'Dropped']
                .filter(Boolean)
                .join(' ')}
            </span>
          </span>
          <span className="rw-meta">
            {[item.year, `${count} ${count === 1 ? word : plural}`]
              .filter(Boolean)
              .join(' \u00b7 ')}
            {isSeries && (open ? ' \u25B4' : ' \u25BE')}
          </span>
          {now !== null && <Slider first={first} now={now} />}
          <span className="rw-ends">
            {first !== undefined && <span>First {formatRating(first)}</span>}
            {now !== null && <span className="rw-now">Now {formatRating(now)}</span>}
          </span>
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
  const [choosing, setChoosing] = useState(false)
  const changes = useWatchChanges()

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
  }, [changes])

  const items = view === 'movies' ? groupMovies(movies) : seriesItems(series)
  const shown = sortItems(filterItems(items, filter), sort)
  const pages = usePages(shown, `${view}|${filter}|${sort}`)
  const current = FILTERS.find((f) => f.id === filter)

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
        <FilterButton filtered={filter !== 'changed'} onClick={() => setChoosing(true)} />
      </div>
      <p className="rw-showing" aria-live="polite">
        Showing {current.showing}
      </p>

      {choosing && (
        <FilterSheet
          fields={[
            { label: 'Show', value: filter, onChange: setFilter, choices: FILTERS },
            { label: 'Sort by', value: sort, onChange: setSort, choices: SORTS },
          ]}
          onClear={() => {
            setFilter('changed')
            setSort('default')
          }}
          onClose={() => setChoosing(false)}
        />
      )}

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
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import { formatRating, formatChange } from '../format'
import { ratingThemeColour } from '../topRated'
import { PosterButton } from '../Poster'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import Toggle from '../Toggle'
import { FilterButton, FilterChips, FilterSheet } from '../Filters'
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

// One title as a row: its name, the line from first to latest rating, and
// the change. A movie opens its details; a series shows its seasons.
function Row({ item, seasons, onDetails }) {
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
    <li className={`rw-row rw-${outcome}`}>
      <PosterButton path={item.poster_path} title={item.title} onClick={onDetails} />
      <button
        type="button"
        className="rw-name"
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
      </button>
      {now !== null ? <Slider first={first} now={now} /> : <span className="rw-slider-empty" />}
      <span className="rw-ends">
        {first !== undefined && <span style={{ color: ratingThemeColour(first) }}>{formatRating(first)}</span>}
        {now !== null && (
          <>
            {' \u2192 '}
            <span style={{ color: ratingThemeColour(now) }}>{formatRating(now)}</span>
          </>
        )}
      </span>
      <span className="rw-change">
        {[change !== null && formatChange(change), dropped && 'Dropped']
          .filter(Boolean)
          .join(' ')}
      </span>

      {open && (
        <ul className="rw-seasons">
          {seasons.map((s, i) => (
            <li key={`${s.season_no}-${s.rewatch}-${i}`}>
              <span className="rw-meta">
                Season {s.season_no} {'\u00b7'} {s.rewatch} {'\u00b7'} compared with{' '}
                {s.old_watch}
              </span>
              <span>
                <span style={{ color: ratingThemeColour(s.old_rating) }}>{formatRating(s.old_rating)}</span>
                {' \u2192 '}
                <span style={{ color: ratingThemeColour(s.new_rating) }}>{formatRating(s.new_rating)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

const upOf = (items) => items.filter((i) => i.outcome === 'up')
const downOf = (items) => items.filter((i) => i.outcome === 'down')

// The totals in one line, for phones
function Showing({ items }) {
  const up = upOf(items).length
  const down = downOf(items).length
  return (
    <p className="rw-showing">
      {up + down} changed {'\u00b7'} <span className="rw-big-up">{up} up</span> {'\u00b7'}{' '}
      <span className="rw-big-down">{down} down</span>
    </p>
  )
}

// How many went up and down, and the biggest rise, over the whole list
function Summary({ items }) {
  const up = upOf(items)
  const down = downOf(items)
  const best = [...up].sort((a, b) => b.change - a.change)[0]
  return (
    <>
      <div className="rw-summary">
        <div className="card">
          <p className="card-label">Changed</p>
          <p className="rw-big">{up.length + down.length}</p>
        </div>
        <div className="card">
          <p className="card-label">Went up</p>
          <p className="rw-big rw-big-up">{up.length}</p>
        </div>
        <div className="card">
          <p className="card-label">Went down</p>
          <p className="rw-big rw-big-down">{down.length}</p>
        </div>
        <div className="card">
          <p className="card-label">Biggest rise</p>
          <p className="rw-best">
            {best ? `${best.title} ${formatChange(best.change)}` : 'None yet'}
          </p>
        </div>
      </div>
    </>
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
  const [choosing, setChoosing] = useState(false)
  const [filter, setFilter] = useState('changed')
  const [sort, setSort] = useState('default')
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

  return (
    <section className="library rewatch">
      <h1 className="sr-only">Rewatch</h1>
      <div className="library-row rw-row-top">
        <Toggle
          view={view}
          onChange={setView}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
          segmented
        />
        <div className="rw-filters-row">
          <Toggle view={filter} onChange={setFilter} options={FILTERS} />
        </div>
        <FilterChips
          fields={[{ label: 'Sort by', value: sort, onChange: setSort, choices: SORTS }]}
        />
        {/* phones: the totals in one line, and one button for filter and sort */}
        {!loading && !error && <Showing items={items} />}
        <div className="library-tools">
          <FilterButton
            filtered={filter !== 'changed' || sort !== 'default'}
            onClick={() => setChoosing(true)}
          />
        </div>
      </div>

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
          <Summary items={items} />
          {shown.length === 0 && <p className="note">Nothing here.</p>}
          {shown.length > 0 && (
            <div className="rw-table">
              <div className="rw-header" aria-hidden="true">
                <span />
                <span>Name</span>
                <span className="rw-axis">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                </span>
                <span>First {'\u2192'} now</span>
                <span />
              </div>
              <ul className="rw-list">
                {pages.pageItems.map((item) => (
                  <Row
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
            </div>
          )}
          <div className="grid-foot">
            <p className="dot-key" aria-hidden="true">
              <span>
                <i className="rw-key-ring" /> First watch
              </span>
              <span>
                <i className="rw-key-dot" /> Latest rating
              </span>
            </p>
            <Pager {...pages} />
          </div>
        </>
      )}
    </section>
  )
}

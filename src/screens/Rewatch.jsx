import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  formatRating,
  formatChange,
  changeClass,
  statusClass,
} from '../format'
import { PosterButton } from '../Poster'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import Toggle from '../Toggle'
import {
  NARROW,
  SORTS,
  WIDE,
  filterByOutcome,
  outcomeCounts,
  sortRewatch,
} from '../rewatchData'

// old rating -> new rating, with the change next to it
function Compare({ oldRating, newRating, change }) {
  const changeText = formatChange(change)
  return (
    <span className="compare">
      <span className="compare-old">{formatRating(oldRating)}</span>
      <span className="arrow">{'\u2192'}</span>
      <span className="compare-new">{formatRating(newRating)}</span>
      {changeText && <span className={changeClass(change)}>{changeText}</span>}
    </span>
  )
}

// The small word under the numbers. A rewatch with nothing to compare
// against already shows a dash, so it needs no word.
function Outcome({ verdict }) {
  if (verdict === 'No Rating To Compare') return null
  return <span className={statusClass(verdict)}>{verdict}</span>
}

function Result({ item, oldRating, newRating }) {
  return (
    <span className="rewatch-result">
      <Compare oldRating={oldRating} newRating={newRating} change={item.change} />
      <Outcome verdict={item.verdict} />
    </span>
  )
}

// One movie rewatch
function MovieRewatch({ item, onOpen }) {
  return (
    <li className="rewatch-row">
      <div className="rewatch-main">
        <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
        <span className="rewatch-info">
          <h2 className="rewatch-title">{item.title}</h2>
          <span className="rewatch-meta">
            {item.year_released} {'\u00b7'} Rewatch {item.rewatch_no}
          </span>
        </span>
        <Result item={item} oldRating={item.old_rating} newRating={item.new_rating} />
      </div>
    </li>
  )
}

// One series, with its seasons shown when tapped
function SeriesRewatch({ item, seasons, onOpen }) {
  const [open, setOpen] = useState(false)

  return (
    <li className="rewatch-row">
      <div className="rewatch-main">
        <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
        <button
          type="button"
          className="rewatch-head"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          <span className="rewatch-info">
            <span className="rewatch-title">{item.title}</span>
            <span className="rewatch-meta">
              {item.seasons_compared}{' '}
              {Number(item.seasons_compared) === 1 ? 'season' : 'seasons'}
              <span className={open ? 'caret caret-open' : 'caret'} aria-hidden="true" />
            </span>
          </span>
          <Result item={item} oldRating={item.old_avg} newRating={item.new_avg} />
        </button>
      </div>

      {open && (
        <ul className="rewatch-seasons">
          {seasons.map((s, i) => (
            <li key={`${s.season_no}-${s.rewatch}-${i}`} className="rewatch-season">
              <span className="rewatch-info">
                <span className="rewatch-title">
                  Season {s.season_no} {'\u00b7'} {s.rewatch}
                </span>
                <span className="rewatch-meta">Compared with {s.old_watch}</span>
              </span>
              <Result item={s} oldRating={s.old_rating} newRating={s.new_rating} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

// The outcomes that can be picked from either set of chips
const OUTCOMES_IN = (...sets) => sets.flat().map((o) => o.id)

// A row of outcome chips. Which row you see depends on the screen (see App.css).
function Chips({ name, outcomes, active, onPick }) {
  return (
    <div
      className={`rewatch-filters rewatch-filters-${name}`}
      role="group"
      aria-label={`Filter by outcome (${name})`}
    >
      {outcomes.map((o) => (
        <button
          key={o.id}
          type="button"
          className={active === o.id ? 'filter-chip active' : 'filter-chip'}
          aria-pressed={active === o.id}
          onClick={() => onPick(o.id)}
        >
          {o.label} <span className="chip-count">{o.count}</span>
        </button>
      ))}
    </div>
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
  const [outcome, setOutcome] = useState('all')
  const [sort, setSort] = useState('default')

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

  const items = view === 'movies' ? movies : series
  // Laptops list every outcome. Phones get fewer chips, so they fit without scrolling.
  const wide = outcomeCounts(items, WIDE)
  const narrow = outcomeCounts(items, NARROW)
  // an outcome with nothing in this list (after switching Movies / Series) shows everything
  const active = OUTCOMES_IN(wide, narrow).includes(outcome) ? outcome : 'all'
  const shown = sortRewatch(filterByOutcome(items, active), sort)
  const pages = usePages(shown, `${view}|${active}|${sort}`)

  return (
    <section>
      <div className="screen-head">
        <h1 className="sr-only">Rewatch</h1>
        <Toggle
          view={view}
          onChange={setView}
          movies={movies.length}
          series={series.length}
        />
        {!loading && !error && items.length > 0 && (
          <div className="rewatch-controls">
            <Chips name="wide" outcomes={wide} active={active} onPick={setOutcome} />
            <Chips name="narrow" outcomes={narrow} active={active} onPick={setOutcome} />
            <label className="rewatch-sort">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {SORTS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {detail && (
        <TitleDetails key={detail.code} {...detail} onClose={() => setDetail(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && view === 'movies' && (
        movies.length === 0 ? (
          <p className="note">No movie rewatches yet.</p>
        ) : (
          <ul className="rewatch-list">
            {pages.pageItems.map((m) => (
              <MovieRewatch
                key={`${m.movie_code}-${m.rewatch_no}`}
                item={m}
                onOpen={() => setDetail({ type: 'movie', code: m.movie_code })}
              />
            ))}
          </ul>
        )
      )}

      {!loading && !error && view === 'series' && (
        series.length === 0 ? (
          <p className="note">No series rewatches yet.</p>
        ) : (
          <ul className="rewatch-list">
            {pages.pageItems.map((s) => (
              <SeriesRewatch
                key={s.series_code}
                item={s}
                onOpen={() => setDetail({ type: 'series', code: s.series_code })}
                seasons={seasons.filter((x) => x.series_code === s.series_code)}
              />
            ))}
          </ul>
        )
      )}
      {!loading && !error && <Pager {...pages} />}
    </section>
  )
}
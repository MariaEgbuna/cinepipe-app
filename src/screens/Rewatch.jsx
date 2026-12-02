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
import { filterByOutcome, outcomeCounts } from '../rewatchData'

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

export default function Rewatch() {
  const [view, setView] = useState('movies')
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [seasons, setSeasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [detail, setDetail] = useState(null)
  const [outcome, setOutcome] = useState('all')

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
  const outcomes = outcomeCounts(items)
  // an outcome with nothing in this list (after switching Movies / Series) shows everything
  const active = outcomes.some((o) => o.id === outcome) ? outcome : 'all'
  const shown = filterByOutcome(items, active)
  const pages = usePages(shown, `${view}|${active}`)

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
          <div className="rewatch-filters" role="group" aria-label="Filter by outcome">
            {outcomes.map((o) => (
              <button
                key={o.id}
                type="button"
                className={active === o.id ? 'filter-chip active' : 'filter-chip'}
                aria-pressed={active === o.id}
                onClick={() => setOutcome(o.id)}
              >
                {o.label} {o.count}
              </button>
            ))}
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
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

// old rating -> new rating, with the change next to it
function Compare({ oldRating, newRating, change }) {
  const changeText = formatChange(change)
  return (
    <span className="compare">
      <span className="rating rating-old">{formatRating(oldRating)}</span>
      <span className="arrow">{'\u2192'}</span>
      <span className="rating">{formatRating(newRating)}</span>
      {changeText && <span className={changeClass(change)}>{changeText}</span>}
    </span>
  )
}

// One movie rewatch
function MovieRewatch({ item, onOpen }) {
  return (
    <li className="rewatch-card">
      <div className="rewatch-main">
        <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
        <div className="rewatch-info">
          <h2 className="card-title">{item.title}</h2>
          <p className="meta">
            {item.year_released} {'\u00b7'} Rewatch {item.rewatch_no}
          </p>
          <Compare
            oldRating={item.old_rating}
            newRating={item.new_rating}
            change={item.change}
          />
          <span className={statusClass(item.verdict)}>{item.verdict}</span>
          <p className="detail">Compared with {item.old_watch}</p>
        </div>
      </div>
    </li>
  )
}

// One series, with its seasons shown when tapped
function SeriesRewatch({ item, seasons, onOpen }) {
  const [open, setOpen] = useState(false)

  return (
    <li className="rewatch-card">
      <div className="rewatch-main">
        <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
        <button
          type="button"
          className="card-head"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          <span className="rewatch-info">
            <span className="card-title">{item.title}</span>
            <span className="meta">
              {item.seasons_compared}{' '}
              {Number(item.seasons_compared) === 1 ? 'season' : 'seasons'} compared
            </span>
            <Compare
              oldRating={item.old_avg}
              newRating={item.new_avg}
              change={item.change}
            />
            <span className={statusClass(item.verdict)}>{item.verdict}</span>
            <span className="expand">{open ? 'Hide seasons' : 'Show seasons'}</span>
          </span>
        </button>
      </div>

      {open && (
        <ul className="sub">
          {seasons.map((s, i) => (
            <li key={`${s.season_no}-${s.rewatch}-${i}`} className="sub-row">
              <div className="card-top">
                <span className="sub-title">
                  Season {s.season_no} {'\u00b7'} {s.rewatch}
                </span>
                <span className={statusClass(s.verdict)}>{s.verdict}</span>
              </div>
              <Compare
                oldRating={s.old_rating}
                newRating={s.new_rating}
                change={s.change}
              />
              <p className="detail">Compared with {s.old_watch}</p>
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

  const pages = usePages(view === 'movies' ? movies : series, view)

  return (
    <section>
      <div className="screen-head">
        <h1 className="screen-title">Rewatch</h1>
        <Toggle
          view={view}
          onChange={setView}
          movies={movies.length}
          series={series.length}
        />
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
          <ul className="rewatch-grid">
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
          <ul className="rewatch-grid">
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
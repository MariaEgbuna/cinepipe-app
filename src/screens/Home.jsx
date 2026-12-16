import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Poster from '../Poster'
import Icon from '../Icon'
import TitleDetails from '../TitleDetails'
import DailyPick from '../DailyPick'
import { fetchAll } from '../fetchAll'
import { monthSummary, onThisDay } from '../homeData'
import { watchDate } from '../watchDate'
import { toContinue } from '../recommend'
import { useWatchChanges } from '../logWatch'
import CurrentlyWatching from './CurrentlyWatching'
import ContinueWatching from './ContinueWatching'

const plural = (n, one) => (n === 1 ? one : `${one}s`)

// The month in one card: hours first, split into movies and seasons.
// Early in a month it shows the one before.
function MonthCard({ summary }) {
  const name = summary.month.split(' ')[0]
  const total = summary.movieMins + summary.seasonMins
  return (
    <div className="card month-card">
      <p className="month-top">
        <span>
          <strong className="month-hours">{summary.hours}h</strong> watched in {name}
        </span>
        <span className="month-started">{summary.started} started</span>
      </p>
      <div className="split-bar" role="img" aria-label="Movie hours and season hours">
        {total > 0 && (
          <>
            <span style={{ flex: summary.movieMins }} />
            <span style={{ flex: summary.seasonMins }} />
          </>
        )}
      </div>
      <p className="month-kinds">
        <span>
          {summary.movies} {plural(summary.movies, 'movie')} {'·'} {summary.movieHours}h
        </span>
        <span>
          {summary.seasons} {plural(summary.seasons, 'season')} {'·'} {summary.seasonHours}h
        </span>
      </p>
    </div>
  )
}

// A card that opens into what you finished on this date before
function OnThisDay({ memories, titles, onOpen }) {
  const [open, setOpen] = useState(false)
  const found = memories.map((w) => {
    const t = titles.get(`${w.media_type}:${w.code}`)
    return {
      key: `${w.media_type}-${w.log_id}`,
      type: w.media_type,
      code: w.code,
      title: t?.title ?? w.code,
      poster: t?.poster_path,
      year: watchDate(w).slice(0, 4),
      season: w.season_no !== null ? `S${String(w.season_no).padStart(2, '0')}` : null,
    }
  })
  const years = [...new Set(found.map((m) => m.year))]
  // "2 series, 1 movie": two seasons of one series count once
  const count = (type) => new Set(found.filter((m) => m.type === type).map((m) => m.code)).size
  const series = count('series')
  const movies = count('movie')
  const counted = [series && `${series} series`, movies && `${movies} ${plural(movies, 'movie')}`]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="card memories">
      <button
        type="button"
        className="memories-line"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="memories-posters">
          {found.map((m) => (
            <Poster key={m.key} path={m.poster} title={m.title} />
          ))}
        </span>
        <span className="memories-text">
          <strong>On this day</strong>
          <span>
            {counted} finished in{' '}
            {years.length === 1 ? years[0] : 'earlier years'}
          </span>
        </span>
        <span className={open ? 'chevron open' : 'chevron'}>
          <Icon name="chevronRight" size={18} />
        </span>
      </button>
      {open && (
        <ul className="memories-list">
          {found.map((m) => (
            <li key={m.key}>
              <button type="button" onClick={() => onOpen({ type: m.type, code: m.code })}>
                <span>{m.title}</span>
                <span className="detail">
                  {[m.season, m.year].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// What's in progress, how the month is going, today's pick, shows to pick
// up again, and anything finished on this date in earlier years
export default function Home({ onTab }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const changes = useWatchChanges()

  // Loaded apart from Currently Watching, so a problem here doesn't hide it
  useEffect(() => {
    let cancelled = false
    async function load() {
      // CurrentlyWatching shows the missing settings message
      if (!supabase) return
      const results = await Promise.all([
        fetchAll('watch_history'),
        fetchAll('watch_minutes'),
        supabase.from('library_movies').select('movie_code, title, poster_path'),
        supabase
          .from('library_series')
          .select('series_code, title, poster_path, progress, watch_status'),
        supabase.from('now_watching_series').select('series_code'),
      ])
      if (cancelled) return
      const failed = results.find((r) => r.error)
      if (failed) {
        setError(failed.error.message)
        return
      }
      const [watches, minutes, movies, series, watching] = results.map((r) => r.data)
      setData({
        watches,
        minutes: new Map(
          minutes.map((m) => [`${m.media_type}-${m.log_id}`, Number(m.minutes) || 0]),
        ),
        titles: new Map([
          ...movies.map((m) => [`movie:${m.movie_code}`, m]),
          ...series.map((s) => [`series:${s.series_code}`, s]),
        ]),
        continuing: toContinue(
          series,
          watches,
          watching.map((s) => s.series_code),
        ),
      })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [changes])

  const memories = data ? onThisDay(data.watches) : []
  const summary = data ? monthSummary(data.watches, data.minutes) : null

  return (
    <section className="home">
      <h1 className="sr-only">Home</h1>
      <CurrentlyWatching onOpen={setOpen} />

      {error && (
        <p className="note note-error home-section">
          Could not load the rest of this page: {error}
        </p>
      )}
      {!error && !data && supabase && <p className="note home-section">Loading...</p>}

      {data && (
        <>
          <ContinueWatching series={data.continuing} onOpen={setOpen} />
          <section className="home-section">
            <div className="section-head">
              <h2>{summary.title}</h2>
              <button type="button" className="head-link" onClick={() => onTab('stats')}>
                Stats
              </button>
            </div>
            <div className="home-bottom">
              <MonthCard summary={summary} />
              <div className="home-side">
                <DailyPick onOpen={setOpen} />
                {/* only appears on days with something to look back on */}
                {memories.length > 0 && (
                  <OnThisDay memories={memories} titles={data.titles} onOpen={setOpen} />
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}
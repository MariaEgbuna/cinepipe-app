import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import HomeTile from '../HomeTile'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import { monthSummary, recentlyFinished, pickNext, watchDate } from '../homeData'
import { recommendationPool, toContinue } from '../recommend'
import CurrentlyWatching from './CurrentlyWatching'
import ContinueWatching from './ContinueWatching'

// How many recommendations fit before Shuffle has something new to show.
// Phones show fewer (see App.css).
const PICKS = 6
const PHONE_PICKS = 3

// "29 Nov", with the year added if it isn't this one
function shortDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: y === new Date().getFullYear() ? undefined : 'numeric',
  })
}

function MonthTotals({ summary, onStats }) {
  const figures = [
    ['Movies finished', summary.movies],
    ['Seasons finished', summary.seasons],
    ['Hours watched', summary.hours],
    ['Started', summary.started],
  ]
  return (
    <section className="home-section">
      <div className="home-head">
        <div>
          <h2>{summary.title}</h2>
          <p className="home-note">{summary.month}</p>
        </div>
        <button type="button" className="home-link home-link-wide" onClick={onStats}>
          Stats
        </button>
      </div>
      <dl className="month-figures">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// What's in progress, then how the month is going, what you finished
// lately, shows to continue and recommendations
export default function Home({ onTab }) {
  const [data, setData] = useState(null)
  const [picks, setPicks] = useState([])
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)

  // Loaded apart from Currently watching, so a problem here doesn't hide it
  useEffect(() => {
    let cancelled = false
    async function load() {
      // CurrentlyWatching shows the missing settings message
      if (!supabase) return
      const results = await Promise.all([
        fetchAll('watch_history'),
        fetchAll('watch_minutes'),
        supabase
          .from('library_movies')
          .select('movie_code, title, poster_path, year_released, genres, watch_status'),
        supabase
          .from('library_series')
          .select(
            'series_code, title, poster_path, year_released, genres, progress, watch_status',
          ),
        supabase.from('genre_ratings').select('*'),
        supabase.from('now_watching_series').select('series_code'),
      ])
      if (cancelled) return
      const failed = results.find((r) => r.error)
      if (failed) {
        setError(failed.error.message)
        return
      }
      const [watches, minutes, movieRows, seriesRows, genreRatings, watching] =
        results.map((r) => r.data)
      const movies = movieRows.map((m) => ({
        ...m,
        type: 'movie',
        code: m.movie_code,
        key: `movie:${m.movie_code}`,
      }))
      const series = seriesRows.map((s) => ({
        ...s,
        type: 'series',
        code: s.series_code,
        key: `series:${s.series_code}`,
      }))
      // Recommendations only come from things you haven't started
      const { pool, byTaste } = recommendationPool(
        movies.filter((m) => m.watch_status === 'Pending'),
        series.filter((s) => s.watch_status === 'Not Started'),
        genreRatings,
      )
      setData({
        watches,
        minutes: new Map(
          minutes.map((m) => [`${m.media_type}-${m.log_id}`, Number(m.minutes) || 0]),
        ),
        titles: new Map([...movies, ...series].map((t) => [t.key, t])),
        pool,
        byTaste,
        continuing: toContinue(
          series,
          watches,
          watching.map((s) => s.series_code),
        ),
      })
      setPicks(pickNext(pool, [], PICKS))
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const recent = data ? recentlyFinished(data.watches) : []

  return (
    <section>
      {/* the tab already says Home, so this is only for screen readers */}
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
          <MonthTotals
            summary={monthSummary(data.watches, data.minutes)}
            onStats={() => onTab('stats')}
          />

          <section className="home-section">
            <div className="home-head">
              <h2>Recently finished</h2>
              <button type="button" className="home-link" onClick={() => onTab('diary')}>
                Open Diary
              </button>
            </div>
            {recent.length === 0 && <p className="note">Nothing finished yet.</p>}
            <ul className="home-row">
              {recent.map((w) => {
                const t = data.titles.get(`${w.media_type}:${w.code}`)
                return (
                  <HomeTile
                    key={`${w.media_type}-${w.log_id}`}
                    title={t?.title ?? w.code}
                    poster={t?.poster_path}
                    sub={[
                      w.season_no !== null
                        ? `S${String(w.season_no).padStart(2, '0')}`
                        : null,
                      shortDate(watchDate(w)),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    rating={w.rating}
                    onClick={() => setOpen({ type: w.media_type, code: w.code })}
                  />
                )
              })}
            </ul>
          </section>

          <ContinueWatching series={data.continuing} onOpen={setOpen} />

          <section className="home-section">
            <div className="home-head">
              <div>
                <h2>Recommended for you</h2>
                {data.pool.length > 0 && (
                  <p className="home-note">
                    {data.byTaste
                      ? 'Not started, based on your ratings'
                      : 'Random picks you haven’t started'}
                  </p>
                )}
              </div>
              <div className="home-actions">
                <button
                  type="button"
                  className="home-link"
                  onClick={() => onTab('watchlist')}
                >
                  Watchlist
                </button>
                {data.pool.length > PHONE_PICKS && (
                  <button
                    type="button"
                    className={
                      data.pool.length > PICKS ? 'shuffle' : 'shuffle shuffle-narrow'
                    }
                    onClick={() => setPicks(pickNext(data.pool, picks, PICKS))}
                  >
                    Shuffle
                  </button>
                )}
              </div>
            </div>
            {picks.length === 0 && (
              <p className="note">Nothing waiting to be started.</p>
            )}
            <ul className="home-row short-row">
              {picks.map((item) => (
                <HomeTile
                  key={item.key}
                  title={item.title}
                  poster={item.poster_path}
                  sub={[item.year_released, item.type === 'series' ? 'Series' : null]
                    .filter(Boolean)
                    .join(' · ')}
                  reason={item.reason}
                  onClick={() => setOpen({ type: item.type, code: item.code })}
                />
              ))}
            </ul>
          </section>
        </>
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}
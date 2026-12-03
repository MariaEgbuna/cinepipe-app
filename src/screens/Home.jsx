import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import HomeTile from '../HomeTile'
import DailyPick from '../DailyPick'
import TitleDetails from '../TitleDetails'
import { fetchAll } from '../fetchAll'
import { monthSummary, recentlyFinished, onThisDay, watchDate } from '../homeData'
import { recommendationPool, toContinue } from '../recommend'
import { dailyPick } from '../dailyPick'
import CurrentlyWatching from './CurrentlyWatching'
import ContinueWatching from './ContinueWatching'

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
// lately, shows to continue and today's recommendation
export default function Home({ onTab }) {
  const [data, setData] = useState(null)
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
        // every column: Today's Pick also shows the length and synopsis
        supabase.from('library_movies').select('*'),
        supabase.from('library_series').select('*'),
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
      const { pool } = recommendationPool(
        movies.filter((m) => m.watch_status === 'Pending'),
        series.filter((s) => s.watch_status === 'Not Started'),
        genreRatings,
      )
      const titles = new Map([...movies, ...series].map((t) => [t.key, t]))
      setData({
        watches,
        minutes: new Map(
          minutes.map((m) => [`${m.media_type}-${m.log_id}`, Number(m.minutes) || 0]),
        ),
        titles,
        pick: dailyPick(pool, titles),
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
  }, [])

  const recent = data ? recentlyFinished(data.watches) : []
  const memories = data ? onThisDay(data.watches) : []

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
                <h2>Today’s Pick</h2>
                {data.pick && <p className="home-note">One title, picked for today</p>}
              </div>
              <button
                type="button"
                className="home-link"
                onClick={() => onTab('watchlist')}
              >
                Watchlist
              </button>
            </div>
            {data.pick ? (
              <DailyPick
                item={data.pick}
                onClick={() => setOpen({ type: data.pick.type, code: data.pick.code })}
              />
            ) : (
              <p className="note">Nothing waiting to be started.</p>
            )}
          </section>

          {/* only appears on days with something to look back on */}
          {memories.length > 0 && (
            <section className="home-section">
              <div className="home-head">
                <h2>On this day</h2>
              </div>
              <ul className="home-row">
                {memories.map((w) => {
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
                        watchDate(w).slice(0, 4),
                      ]
                        .filter(Boolean)
                        .join(' \u00b7 ')}
                      rating={w.rating}
                      onClick={() => setOpen({ type: w.media_type, code: w.code })}
                    />
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}
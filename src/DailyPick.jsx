import { useEffect, useState } from 'react'
import { useOwner } from './owner'
import { supabase } from './supabaseClient'
import Poster from './Poster'
import { recommendationPool } from './recommend'
import { choosePick, lagosDay } from './dailyPick'
import { useWatchChanges } from './logWatch'
import { fetchLibrary } from './fetchAll'

// Today's recommendation. It loads by itself, and shows nothing if there
// is nothing to start or it could not load.
export default function DailyPick({ onOpen }) {
  const [pick, setPick] = useState(null)
  // false until the database can remember skips (app-skip-pick.sql)
  const [canSkip, setCanSkip] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [skips, setSkips] = useState(0)
  const [error, setError] = useState(null)
  const changes = useWatchChanges()
  const isOwner = useOwner()

  // Goes up each time you come back to the app, so an open tab or home
  // screen app picks up a new day without a manual reload
  const [visits, setVisits] = useState(0)

  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === 'visible') setVisits((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let cancelled = false
    async function load() {
      const results = await Promise.all([
        // every column: the choice also depends on genres and length
        fetchLibrary('library_movies', '*'),
        fetchLibrary('library_series', '*'),
        supabase.from('genre_ratings').select('*'),
        // what has been shown lately, shared by all your devices
        supabase.rpc('recent_daily_picks'),
      ])
      // what you said "Not this one" to today. The card still works if this
      // fails, only without the link.
      const skipped = isOwner ? await supabase.rpc('skipped_today') : null
      if (cancelled || results.some((r) => r.error)) return
      const [movieRows, seriesRows, genreRatings, history] = results.map((r) => r.data)
      setCanSkip(Boolean(skipped && !skipped.error))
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
      const titles = new Map([...movies, ...series].map((t) => [t.key, t]))
      const keyOf = (row) => `${row.media_type}:${row.code}`

      // If today already has a pick, show it and stop
      const day = lagosDay()
      const saved = history.find((row) => row.pick_date === day)
      if (saved && titles.has(keyOf(saved))) {
        setPick(titles.get(keyOf(saved)))
        return
      }

      const passed = new Set((skipped?.data ?? []).map(keyOf))

      // Recommendations only come from things you haven't started
      // Skip anything due in a later year, going by the Lagos date
      const thisYear = Number(day.slice(0, 4))
      const isOut = (t) => !(Number(t.year_released) > thisYear)
      const isOpen = (t) => isOut(t) && !passed.has(t.key)
      const { pool } = recommendationPool(
        movies.filter((m) => m.watch_status === 'Pending' && isOpen(m)),
        series.filter((s) => s.watch_status === 'Not Started' && isOpen(s)),
        genreRatings,
      )
      const choice = choosePick(pool, history, day)
      if (!choice) {
        setPick(null)
        return
      }

      // Visitors see the same choice but never save it
      if (!isOwner) {
        setPick(choice)
        return
      }

      // Save it. The database answers with the title that won, which may
      // be one another device saved a moment earlier.
      const { data, error } = await supabase.rpc('save_daily_pick', {
        p_media_type: choice.type,
        p_code: String(choice.code),
      })
      if (cancelled || error) return
      setPick(titles.get(keyOf(data[0] ?? {})) ?? choice)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [changes, visits, skips, isOwner])

  if (!pick) return null
  const open = () => onOpen({ type: pick.type, code: pick.code })

  async function skip() {
    setSkipping(true)
    setError(null)
    const { error } = await supabase.rpc('skip_daily_pick', {
      p_media_type: pick.type,
      p_code: String(pick.code),
    })
    setSkipping(false)
    if (error) setError('Could not skip it. Check your internet and try again.')
    else setSkips((n) => n + 1)
  }

  return (
    <div className="card daily-pick">
      <Poster path={pick.poster_path} title={pick.title} />
      <div className="daily-side">
        <p className="daily-label">
          Today’s Pick · {pick.type === 'series' ? 'Series' : 'Movie'}
        </p>
        <h2 className="daily-title">{pick.title}</h2>
        <p className="detail">{pick.year_released}</p>
        <div className="daily-actions">
          <button type="button" className="now-main" aria-haspopup="dialog" onClick={open}>
            View
          </button>
          {canSkip && (
            <button type="button" className="daily-skip" onClick={skip} disabled={skipping}>
              Not this one
            </button>
          )}
        </div>
        {error && <p className="note note-error daily-error">{error}</p>}
      </div>
    </div>
  )
}
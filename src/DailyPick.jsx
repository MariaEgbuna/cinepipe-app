import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Poster from './Poster'
import { recommendationPool } from './recommend'
import { dailyPick } from './dailyPick'
import { useWatchChanges } from './logWatch'

// Today's recommendation. It loads by itself, and shows nothing if there
// is nothing to start or it could not load.
export default function DailyPick({ active, hidden, onOpen }) {
  const [pick, setPick] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()

  if (active && !visited) setVisited(true)

  useEffect(() => {
    if (!visited || !supabase) return
    let cancelled = false
    async function load() {
      const results = await Promise.all([
        // every column: the choice also depends on genres and length
        supabase.from('library_movies').select('*'),
        supabase.from('library_series').select('*'),
        supabase.from('genre_ratings').select('*'),
      ])
      if (cancelled || results.some((r) => r.error)) return
      const [movieRows, seriesRows, genreRatings] = results.map((r) => r.data)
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
      setPick(dailyPick(pool, titles))
    }
    load()
    return () => {
      cancelled = true
    }
  }, [visited, changes])

  if (!pick || hidden) return null
  const open = () => onOpen({ type: pick.type, code: pick.code })

  return (
    <div className="daily-pick">
      <Poster path={pick.poster_path} title={pick.title} />
      <div className="daily-info">
        <p className="daily-label">
          Today’s Pick · {pick.type === 'series' ? 'Series' : 'Movie'}
        </p>
        <h2 className="daily-title">{pick.title}</h2>
        <p className="detail">{pick.year_released}</p>
      </div>
      <button type="button" className="now-main" aria-haspopup="dialog" onClick={open}>
        View
      </button>
    </div>
  )
}

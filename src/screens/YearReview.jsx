import { useState } from 'react'
import RankedList from '../RankedList'

// A watch belongs to the year and month it finished
// (or started, if there is no finish date)
const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

const monthName = (month) =>
  new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'long' })

function summarise(watches, minutes) {
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const rated = watches.filter((w) => w.rating !== null)
  const mins = finished.reduce(
    (sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0),
    0,
  )

  const perMonth = new Map()
  for (const w of finished) {
    const m = watchDate(w).slice(5, 7)
    perMonth.set(m, (perMonth.get(m) ?? 0) + 1)
  }
  const most = Math.max(0, ...perMonth.values())

  // Best rating for each movie or season, highest first, then newest
  const best = new Map()
  for (const w of [...rated].sort(
    (a, b) => b.rating - a.rating || watchDate(b).localeCompare(watchDate(a)),
  )) {
    const key = `${w.media_type}-${w.code}-${w.season_no}`
    if (!best.has(key)) best.set(key, w)
  }

  return {
    movies: finished.filter((w) => w.media_type === 'movie').length,
    seasons: finished.filter((w) => w.media_type === 'series').length,
    rewatches: finished.filter((w) => w.is_rewatch).length,
    hours: Math.round(mins / 60),
    average: rated.length
      ? rated.reduce((sum, w) => sum + Number(w.rating), 0) / rated.length
      : null,
    busiest: [...perMonth]
      .filter(([, n]) => n === most)
      .map(([m]) => m)
      .sort()
      .map(monthName),
    busiestCount: most,
    top: [...best.values()].slice(0, 10),
  }
}

const plural = (n, word) =>
  `${n} ${n === 1 ? word : word === 'rewatch' ? 'rewatches' : `${word}s`}`

export default function YearReview({ watches, minutes, titles, onOpen }) {
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()
  const [picked, setPicked] = useState(null)
  const [all, setAll] = useState(false)
  const year = picked ?? years[0]

  if (!year) return <p className="note">No watches logged yet.</p>

  const s = summarise(
    watches.filter((w) => watchDate(w).startsWith(year)),
    minutes,
  )
  // years are newest first, so the older one comes after
  const index = years.indexOf(year)

  return (
    <>
      <div className="switcher-row year-switcher">
        <button
          type="button"
          className="switcher-arrow"
          aria-label="Earlier year"
          disabled={index === years.length - 1}
          onClick={() => setPicked(years[index + 1])}
        >
          &#8249;
        </button>
        <h2 aria-live="polite">{year}</h2>
        <button
          type="button"
          className="switcher-arrow"
          aria-label="Later year"
          disabled={index <= 0}
          onClick={() => setPicked(years[index - 1])}
        >
          &#8250;
        </button>
      </div>

      <div className="year-card">
        <p className="year-hours">
          <strong>{s.hours}</strong> hours watched
        </p>
        <p>
          {[
            plural(s.movies, 'movie'),
            plural(s.seasons, 'season'),
            plural(s.rewatches, 'rewatch'),
          ].join(' \u00b7 ')}
        </p>
        <p className="year-small">
          Avg {s.average === null ? '-' : s.average.toFixed(1)} {'\u00b7'} Busiest:{' '}
          {s.busiest.join(', ') || '-'}
          {s.busiestCount ? ` (${s.busiestCount})` : ''}
        </p>
      </div>

      <div className="stats-head">
        <h2>Top rated</h2>
        {s.top.length > 3 && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show less' : `See all ${s.top.length}`}
          </button>
        )}
      </div>
      {s.top.length === 0 ? (
        <p className="note">Nothing rated this year.</p>
      ) : (
        <RankedList
          watches={all ? s.top : s.top.slice(0, 3)}
          titles={titles}
          onOpen={onOpen}
        />
      )}
    </>
  )
}
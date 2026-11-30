import { useState } from 'react'
import { formatRating } from '../format'
import Poster from '../Poster'

// A watch belongs to the year and month it finished
// (or started, if there is no finish date)
const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

const monthName = (month) =>
  new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'long' })

export function summarise(watches, minutes) {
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

export function Figure({ label, value, note }) {
  return (
    <div className="figure">
      <dt>{label}</dt>
      <dd>
        {value}
        {note && <span>{note}</span>}
      </dd>
    </div>
  )
}

export default function YearReview({ watches, minutes, titles, onOpen }) {
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()
  const [picked, setPicked] = useState(null)
  const year = picked ?? years[0]

  if (!year) return <p className="note">No watches logged yet.</p>

  const s = summarise(
    watches.filter((w) => watchDate(w).startsWith(year)),
    minutes,
  )
  const soFar = Number(year) === new Date().getFullYear()

  return (
    <>
      <label className="filter filter-inline">
        Year
        <select value={year} onChange={(e) => setPicked(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>

      <h2 className="section-title">
        Your {year}
        {soFar ? ' so far' : ''}
      </h2>
      <dl className="figures">
        <Figure label="Movies finished" value={s.movies} />
        <Figure label="Seasons finished" value={s.seasons} />
        <Figure label="Hours watched" value={s.hours} note="finished watches" />
        <Figure label="Rewatches finished" value={s.rewatches} />
        <Figure label="Average rating" value={s.average === null ? '-' : s.average.toFixed(1)} />
        <Figure
          label="Busiest month"
          value={s.busiest.join(', ') || '-'}
          note={s.busiestCount ? `${s.busiestCount} finished` : null}
        />
      </dl>

      <h2 className="section-title">Top rated</h2>
      {s.top.length === 0 && <p className="note">Nothing rated this year.</p>}
      <ul className="grid">
        {s.top.map((w) => {
          const t = titles.get(`${w.media_type}:${w.code}`)
          const name = t?.title ?? w.code
          return (
            <li key={`${w.media_type}-${w.log_id}`}>
              <button
                type="button"
                className="tile"
                aria-haspopup="dialog"
                onClick={() => onOpen({ type: w.media_type, code: w.code })}
              >
                <Poster path={t?.poster_path} title={name} />
                <span className="tile-title">{name}</span>
                <span className="tile-sub">
                  <strong>{formatRating(w.rating)}</strong>
                  {w.season_no !== null && ` · Season ${w.season_no}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {s.top.length === 10 && (
        <p className="note">Up to 10 are shown. Equal ratings are ordered newest first.</p>
      )}
    </>
  )
}

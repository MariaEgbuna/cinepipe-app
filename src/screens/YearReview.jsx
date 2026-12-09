import { useEffect, useState } from 'react'
import Brand from '../Brand'
import { shareYear } from '../shareYear'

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
  const months = Array.from({ length: 12 }, (_, i) => perMonth.get(String(i + 1).padStart(2, '0')) ?? 0)

  return {
    movies: finished.filter((w) => w.media_type === 'movie').length,
    // different series, however many of their seasons you finished
    series: new Set(finished.filter((w) => w.media_type === 'series').map((w) => w.code))
      .size,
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
    months,
  }
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// movies blue, series yellow, rewatches pink
const TILES = ['#8ea2ff', '#ffd23f', '#ff8fb1']
const LETTERS = 'JFMAMJJASOND'

// One year, as a page you can share as a picture
function Recap({ year, s, onBack }) {
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')

  async function share() {
    setSharing(true)
    setNote('')
    try {
      if ((await shareYear(year, s, TILES)) === 'saved') {
        setNote('Picture saved to your downloads.')
      }
    } catch {
      setNote('Could not make the picture. Please try again.')
    }
    setSharing(false)
  }

  return (
    <div className="recap">
      <div className="recap-top">
        <button type="button" className="recap-back" onClick={onBack}>
          {'\u2039'} Years
        </button>
        <button type="button" className="recap-share" disabled={sharing} onClick={share}>
          Share image
        </button>
      </div>
      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}

      <div className="recap-logo">
        <p className="recap-brand">
          <Brand />
        </p>
        <p className="recap-year">{year} in review</p>
        <p className="recap-hours">{s.hours}</p>
        <p className="recap-label">hours watched</p>
      </div>

      <div className="recap-tiles">
        {[
          ['Movies', s.movies],
          ['Series', s.series],
          ['Rewatches', s.rewatches],
        ].map(([label, n], i) => (
          <div key={label} style={{ background: TILES[i] }}>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>

      <div className="recap-card">
        <p className="recap-row">
          Average rating
          <strong>{s.average === null ? '-' : s.average.toFixed(1)}</strong>
        </p>
        <div className="recap-bar" aria-hidden="true">
          <span style={{ width: `${(s.average ?? 0) * 10}%` }} />
        </div>
      </div>

      <div className="recap-card">
        <p className="recap-row">
          Busiest month
          <strong>
            {s.busiest.join(', ') || '-'}
            {s.busiestCount ? ` (${s.busiestCount})` : ''}
          </strong>
        </p>
        <div className="recap-months">
          {s.months.map((n, i) => (
            <span
              key={i}
              className={n > 0 && n === s.busiestCount ? 'top' : undefined}
              title={String(n)}
            >
              <i style={{ height: s.busiestCount ? `${Math.max(3, (n / s.busiestCount) * 40)}px` : '3px' }} />
              {LETTERS[i]}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

// One card for each year you logged something, newest first. Tap one for the
// recap. It is one step in the history, so the phone's back button closes it.
export default function YearReview({ watches, minutes }) {
  const [picked, setPicked] = useState(null)
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()

  useEffect(() => {
    if (!picked) return
    const close = () => setPicked(null)
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [picked])

  function open(year) {
    window.history.pushState({ recap: true }, '')
    setPicked(year)
    window.scrollTo({ top: 0 })
  }

  if (years.length === 0) return <p className="note">No watches logged yet.</p>

  const summary = (year) =>
    summarise(
      watches.filter((w) => watchDate(w).startsWith(year)),
      minutes,
    )

  if (picked) {
    return <Recap year={picked} s={summary(picked)} onBack={() => window.history.back()} />
  }

  return (
    <div className="year-list">
      {years.map((year) => {
        const s = summary(year)
        return (
          <button key={year} type="button" className="year-card" onClick={() => open(year)}>
            <span className="year-name">{year}</span>
            <span className="year-facts">
              {[
                count(s.movies, 'movie', 'movies'),
                count(s.series, 'series', 'series'),
                count(s.rewatches, 'rewatch', 'rewatches'),
              ].join(' \u00b7 ')}
            </span>
            <span className="year-hours">
              <strong>{s.hours}</strong> hours
            </span>
          </button>
        )
      })}
    </div>
  )
}

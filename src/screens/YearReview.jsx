import { useEffect, useState } from 'react'
import Brand from '../Brand'
import { rewatchParts, shareYear, splitPieces } from '../shareYear'

// A watch belongs to the year and month it finished
// (or started, if there is no finish date)
const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

const monthName = (month) =>
  new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'long' })

// One month's movies and seasons, plus how many different shows the seasons
// came from (three seasons of one show is 3 seasons but 1 show)
function splitOf(finished, month, months) {
  const shows = new Set(
    finished
      .filter((w) => w.media_type === 'series' && watchDate(w).slice(5, 7) === month)
      .map((w) => w.code),
  )
  return { ...months[Number(month) - 1], shows: shows.size }
}

function summarise(watches, minutes) {
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const rated = watches.filter((w) => w.rating !== null)
  const mins = finished.reduce(
    (sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0),
    0,
  )

  // finished movies and finished seasons in each month, January first
  const months = Array.from({ length: 12 }, () => ({ movies: 0, seasons: 0 }))
  for (const w of finished) {
    const month = months[Number(watchDate(w).slice(5, 7)) - 1]
    if (w.media_type === 'movie') month.movies += 1
    else month.seasons += 1
  }
  const totals = months.map((m) => m.movies + m.seasons)
  const most = Math.max(0, ...totals)
  // the busiest month (or months, if there is a tie), as two-digit numbers
  const busiestMonths = most
    ? totals.flatMap((n, i) => (n === most ? [String(i + 1).padStart(2, '0')] : []))
    : []

  return {
    movies: finished.filter((w) => w.media_type === 'movie').length,
    // different series, however many of their seasons you finished
    series: new Set(finished.filter((w) => w.media_type === 'series').map((w) => w.code))
      .size,
    // movie rewatches count each watch, like the Movies tile
    movieRewatches: finished.filter((w) => w.media_type === 'movie' && w.is_rewatch).length,
    // rewatched series count each show once, like the Series tile
    seriesRewatched: new Set(
      finished.filter((w) => w.media_type === 'series' && w.is_rewatch).map((w) => w.code),
    ).size,
    hours: Math.round(mins / 60),
    average: rated.length
      ? rated.reduce((sum, w) => sum + Number(w.rating), 0) / rated.length
      : null,
    busiest: busiestMonths.map(monthName),
    busiestCount: most,
    // the movie and season split, only when one month is the busiest
    busiestSplit: busiestMonths.length === 1 ? splitOf(finished, busiestMonths[0], months) : null,
    months,
  }
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// movies blue, series yellow, and pink for the rewatch numbers
const TILES = ['#8ea2ff', '#ffd23f', '#ff8fb1']
const LETTERS = 'JFMAMJJASOND'
const BAR_HEIGHT = 64 // height in pixels of the busiest month's bar

// height of one part of a bar, never thinner than 2px so it stays visible
const barPart = (n, most) => `${Math.max(2, (n / most) * BAR_HEIGHT)}px`

// One year, as a page you can share as a picture
function Recap({ year, s, onBack }) {
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')
  const rewatches = rewatchParts(s)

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
        ].map(([label, n], i) => (
          <div key={label} style={{ background: TILES[i] }}>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>

      {/* the rewatches are already in the tiles above, so this says "including" */}
      {rewatches.length > 0 && (
        <p className="recap-card recap-rewatches">
          Including{' '}
          {rewatches.map((part, i) => (
            <span key={part.words}>
              {i > 0 && ' and '}
              <strong style={{ color: TILES[2] }}>{part.n}</strong> {part.words}
            </span>
          ))}
        </p>
      )}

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
        <div className="recap-months" style={{ height: `${BAR_HEIGHT + 20}px` }}>
          {s.months.map((m, i) => (
            <span key={i} title={`${count(m.movies, 'movie', 'movies')}, ${count(m.seasons, 'season', 'seasons')}`}>
              {/* one bar: seasons (yellow) stacked on movies (blue) */}
              <i aria-hidden="true">
                {m.seasons > 0 && (
                  <b style={{ height: barPart(m.seasons, s.busiestCount), background: TILES[1] }} />
                )}
                {m.movies > 0 && (
                  <b style={{ height: barPart(m.movies, s.busiestCount), background: TILES[0] }} />
                )}
                {m.movies + m.seasons === 0 && <b className="recap-empty" />}
              </i>
              {LETTERS[i]}
            </span>
          ))}
        </div>
        <p className="recap-legend">
          <span>
            <i style={{ background: TILES[0] }} />
            Movies
          </span>
          <span>
            <i style={{ background: TILES[1] }} />
            Seasons
          </span>
        </p>
        {/* the busiest month's split, e.g. "20 movies · 25 seasons (12 shows)" */}
        {s.busiestSplit && (
          <p className="recap-split">
            {splitPieces(s.busiestSplit).map((piece, i) =>
              piece.tone ? (
                <b key={i} style={{ color: piece.tone === 'movies' ? TILES[0] : TILES[1] }}>
                  {piece.text}
                </b>
              ) : (
                <span key={i}>{piece.text}</span>
              ),
            )}
          </p>
        )}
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
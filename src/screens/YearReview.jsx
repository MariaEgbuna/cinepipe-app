import { useState } from 'react'
import Brand from '../Brand'
import Icon from '../Icon'
import Toggle from '../Toggle'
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

// 1,248 rather than 1248, as on All time
const grouped = (n) => n.toLocaleString('en-GB')

// movies blue, series yellow, and pink for the rewatch numbers in the
// share picture (the page itself shows them in white)
const TILES = ['#8ea2ff', '#ffd23f', '#ff8fb1']
const LETTERS = 'JFMAMJJASOND'

// The year as a card: the same pieces as the share picture
function RecapCard({ year, s }) {
  const rewatches = rewatchParts(s)
  return (
    <div className="card recap-main">
      <div>
        <p className="recap-brand">
          <Brand />
        </p>
        <p className="recap-year">{year} in review</p>
      </div>

      <div>
        <p className="recap-hours">{grouped(s.hours)}</p>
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
        <p className="recap-rewatches">
          Including{' '}
          {rewatches.map((part, i) => (
            <span key={part.words}>
              {i > 0 && ' and '}
              <strong>{part.n}</strong> {part.words}
            </span>
          ))}
        </p>
      )}

      <div>
        <p className="recap-row">
          Average rating
          <strong>{s.average === null ? '-' : s.average.toFixed(1)}</strong>
        </p>
        <div className="recap-bar" aria-hidden="true">
          <span style={{ width: `${(s.average ?? 0) * 10}%` }} />
        </div>
      </div>

      {s.busiest.length > 0 && (
        <p className="recap-busiest">Busiest month: {s.busiest.join(', ')}</p>
      )}
    </div>
  )
}

// Finished movies and seasons in each month as stacked bars. The busiest
// month stays bright and the rest are dimmed, so the chart points at it.
function MonthsCard({ s }) {
  return (
    <div className="card months-card">
      <div className="card-head">
        <h2 className="card-label">By month</h2>
        <p className="recap-legend" aria-hidden="true">
          <span>
            <i style={{ background: TILES[0] }} />
            Movies
          </span>
          <span>
            <i style={{ background: TILES[1] }} />
            Seasons
          </span>
        </p>
      </div>

      <div className="review-months">
        {s.months.map((m, i) => {
          const total = m.movies + m.seasons
          const busy = s.busiest.includes(monthName(i + 1))
          return (
            <span
              key={i}
              className={busy ? 'busy' : undefined}
              title={`${count(m.movies, 'movie', 'movies')}, ${count(m.seasons, 'season', 'seasons')}`}
            >
              {total === 0 ? (
                // nothing finished: a thin grey line
                <i className="recap-empty" aria-hidden="true" />
              ) : (
                // seasons (yellow) stacked on movies (blue), scaled to the busiest month
                <i
                  aria-hidden="true"
                  style={{ height: `calc((100% - 28px) * ${total / s.busiestCount})` }}
                >
                  {m.seasons > 0 && <b style={{ flex: m.seasons, background: TILES[1] }} />}
                  {m.movies > 0 && <b style={{ flex: m.movies, background: TILES[0] }} />}
                </i>
              )}
              {LETTERS[i]}
            </span>
          )
        })}
      </div>

      {/* "Busiest: March · 23 movies · 22 seasons (15 shows)". With a tie
          there is no single month to split, so only the names show. */}
      {s.busiest.length > 0 && (
        <p className="review-split">
          Busiest: <span className="review-split-month">{s.busiest.join(', ')}</span>
          {s.busiestSplit && ' \u00b7 '}
          {s.busiestSplit &&
            splitPieces(s.busiestSplit).map((piece, i) =>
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
  )
}

// Opens on your latest year. The chips switch years, and the share button
// turns the year into a picture.
export default function YearReview({ watches, minutes }) {
  const [picked, setPicked] = useState(null)
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()

  if (years.length === 0) return <p className="note">No watches logged yet.</p>

  const year = years.includes(picked) ? picked : years[0]
  const s = summarise(
    watches.filter((w) => watchDate(w).startsWith(year)),
    minutes,
  )

  function pick(next) {
    setPicked(next)
    setNote('')
  }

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
    <div className="review">
      <div className="review-top">
        <Toggle
          segmented
          view={year}
          onChange={pick}
          options={years.map((y) => ({ id: y, label: y }))}
        />
        <button type="button" className="review-share" disabled={sharing} onClick={share}>
          <Icon name="share" size={16} />
          Share image
        </button>
      </div>
      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}

      <div className="review-layout">
        <RecapCard year={year} s={s} />
        <div className="review-side">
          <MonthsCard s={s} />
        </div>
      </div>
    </div>
  )
}
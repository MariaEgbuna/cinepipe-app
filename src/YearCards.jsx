// The cards only a single year has: the months, and the year against the last
import { formatNumber } from './format'
import { splitPieces } from './shareYear'
import { monthName } from './statsSummary'

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// movies blue, series green, in the tiles, the bars and the picture
const TILES = ['#8ea2ff', '#2fc4c2']
const LETTERS = 'JFMAMJJASOND'

// One stacked bar for each month: seasons (green) on top of movies (blue),
// scaled to the busiest month. The busiest month stays bright and the rest
// are dimmed, so the chart points at it.
function MonthBars({ s }) {
  return (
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
  )
}

// "23 movies · 22 seasons (15 series)", the numbers in their bar colours
function SplitText({ split }) {
  return splitPieces(split).map((piece, i) =>
    piece.tone ? (
      <b key={i} style={{ color: piece.tone === 'movies' ? 'var(--split-movie)' : 'var(--split-series)' }}>
        {piece.text}
      </b>
    ) : (
      <span key={i}>{piece.text}</span>
    ),
  )
}

// The year month by month
export function MonthsCard({ s }) {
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

      <MonthBars s={s} />

      {/* "Busiest: March · 23 movies · 22 seasons (15 series)". With a tie
          there is no single month to split, so only the names show. */}
      {s.busiest.length > 0 && (
        <p className="review-split">
          Busiest: <span className="review-split-month">{s.busiest.join(', ')}</span>
          {s.busiestSplit && ' · '}
          {s.busiestSplit && <SplitText split={s.busiestSplit} />}
        </p>
      )}
    </div>
  )
}

const signed = (n) => (n > 0 ? `+${n}` : String(n))
const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : undefined)

// The year against the one before it
export function CompareCard({ s, before, last }) {
  const rows = [
    ['Hours', s.hours, before.hours],
    ['Movies', s.movies, before.movies],
    ['Series', s.series, before.series],
  ]
  return (
    <div className="card compare-card">
      <h2 className="card-label">Compared with {last}</h2>
      <div className="review-compare">
        {rows.map(([label, now, was]) => (
          <p key={label}>
            <span>{label}</span>
            <strong>
              {formatNumber(now)}
              <b className={tone(now - was)}>{signed(now - was)}</b>
            </strong>
          </p>
        ))}
      </div>
    </div>
  )
}

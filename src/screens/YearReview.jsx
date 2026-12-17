import { useOwner } from '../owner'
import { useState } from 'react'
import Icon from '../Icon'
import Poster from '../Poster'
import Toggle from '../Toggle'
import DroppedCard from '../DroppedCard'
import { droppedIn } from '../dropped'
import { formatRating } from '../format'
import { ratingThemeColour, topRated } from '../topRated'
import { watchDate } from '../watchDate'
import { shareFailure } from '../shareImage'
import { rewatchParts, rewatchText, shareYear, splitPieces } from '../shareYear'

const monthName = (month) =>
  new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'long' })

// One month's movies and seasons, plus how many different series the seasons
// came from (three seasons of one series is 3 seasons but 1 series)
function splitOf(finished, month, months) {
  const series = new Set(
    finished
      .filter((w) => w.media_type === 'series' && watchDate(w).slice(5, 7) === month)
      .map((w) => w.code),
  )
  return { ...months[Number(month) - 1], series: series.size }
}

// The best movie and the best series of the year, picked the way Rankings
// does it for that year: rewatches left out, a series rated by the average
// of its seasons, and a tie going to the most recent watch.
function favourites(watches, titles) {
  const firsts = watches.filter((w) => !w.is_rewatch)
  return ['movie', 'series'].flatMap((type) => {
    const [best] = topRated(firsts, type, false, 1)
    if (!best) return []
    const t = titles.get(`${type}:${best.watch.code}`)
    return [
      {
        type,
        name: t?.title ?? best.watch.code,
        poster: t?.poster_path,
        rating: formatRating(best.rating),
      },
    ]
  })
}

function summarise(watches, minutes, titles) {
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
    favourites: favourites(watches, titles),
  }
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// 1,248 rather than 1248, as on All time
const grouped = (n) => n.toLocaleString('en-GB')

// movies blue, series green, in the tiles, the bars and the picture
const TILES = ['#8ea2ff', '#2fc4c2']
const LETTERS = 'JFMAMJJASOND'

// The logo with the year beside it
function YearHead({ year }) {
  return (
    <div className="recap-head">
      <img src="/favicon.svg" alt="" width="30" height="30" />
      <p className="recap-year">{year} in review</p>
    </div>
  )
}

function Tiles({ s }) {
  return (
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
  )
}

// The best movie and the best series of the year, each with its poster
function Favourites({ s }) {
  if (s.favourites.length === 0) return null
  return (
    <div className="recap-favs">
      <p className="recap-label">Favorites of the year</p>
      <ul>
        {s.favourites.map((f) => (
          <li key={f.type}>
            <Poster path={f.poster} title={f.name} />
            <span>
              <span className={f.type === 'movie' ? 'fav-movie' : 'fav-series'}>
                {f.type === 'movie' ? 'Movie' : 'Series'}
              </span>
              <strong>{f.name}</strong>
              <span className="fav-rating" style={{ color: ratingThemeColour(f.rating) }}>{f.rating}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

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

// Coloured by the figure as it is written, to one decimal
const averageColour = (s) =>
  s.average === null ? undefined : ratingThemeColour(Number(s.average.toFixed(1)))

// The year as a card on wide screens: the same pieces as the share picture
function RecapCard({ year, s }) {
  const rewatches = rewatchParts(s)
  return (
    <div className="card recap-main">
      <YearHead year={year} />

      <div>
        <p className="recap-hours">{grouped(s.hours)}</p>
        <p className="recap-label">hours watched</p>
      </div>

      <Tiles s={s} />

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
          <strong style={{ color: averageColour(s) }}>{s.average === null ? '-' : s.average.toFixed(1)}</strong>
        </p>
        <div className="recap-bar" aria-hidden="true">
          <span style={{ width: `${(s.average ?? 0) * 10}%`, background: averageColour(s) }} />
        </div>
      </div>

      <Favourites s={s} />

      {s.busiest.length > 0 && (
        <p className="recap-busiest">Busiest month: {s.busiest.join(', ')}</p>
      )}
    </div>
  )
}

// The year on phones: separate cards, like the picture you share
function PhoneCard({ year, s }) {
  const rewatches = rewatchText(s)
  const busiest = s.busiest.join(', ')
  return (
    <div className="recap-phone">
      <YearHead year={year} />

      <div className="recap-box recap-hours-box">
        <p className="recap-hours">{grouped(s.hours)}</p>
        <p className="recap-label">hours watched</p>
      </div>

      <Tiles s={s} />

      <div className="recap-pair">
        <div className="recap-box">
          <p className="recap-label">Rewatches</p>
          <p className="recap-value">
            <strong>{rewatches.total}</strong>
            <span>{rewatches.detail}</span>
          </p>
        </div>
        <div className="recap-box">
          <p className="recap-label">Avg rating</p>
          <p className="recap-value">
            <strong style={{ color: averageColour(s) }}>{s.average === null ? '-' : s.average.toFixed(1)}</strong>
          </p>
          <div className="recap-bar" aria-hidden="true">
            <span style={{ width: `${(s.average ?? 0) * 10}%`, background: averageColour(s) }} />
          </div>
        </div>
      </div>

      <Favourites s={s} />

      <div className="recap-box recap-busy">
        <p className="recap-row">
          <span className="recap-label">Busiest month</span>
          <strong>
            {busiest || '-'}
            {s.busiestCount ? ` · ${s.busiestCount} finished` : ''}
          </strong>
        </p>
        <MonthBars s={s} />
        {s.busiestSplit && (
          <p className="recap-split">
            In {busiest}: <SplitText split={s.busiestSplit} />
          </p>
        )}
      </div>
    </div>
  )
}

// Wide screens: the months in full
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
const capital = (text) => text[0].toUpperCase() + text.slice(1)

// A sentence about the movies and the hours, against the year before
function sentence(movies, hours) {
  if (!movies && !hours) return 'The same number of movies and hours as last year.'
  const moreOrFewer = (n, thing) => `${n > 0 ? 'more' : 'fewer'} ${thing}`
  if (!movies) {
    return `${capital(moreOrFewer(hours, 'hours'))} than last year, with the same number of movies.`
  }
  if (!hours) {
    return `${capital(moreOrFewer(movies, 'movies'))} than last year, with the same hours.`
  }
  // movies and hours going opposite ways shows where the time went
  if (movies * hours < 0) {
    return `${capital(moreOrFewer(movies, 'movies'))} than last year, but ${moreOrFewer(hours, 'hours')} overall, so series took up ${hours > 0 ? 'more' : 'less'} of your time.`
  }
  return `${capital(moreOrFewer(movies, 'movies'))} and ${moreOrFewer(hours, 'hours')} than last year.`
}

// The year against the one before it
function CompareCard({ s, before, last }) {
  const rows = [
    ['Hours', s.hours, before.hours],
    ['Movies', s.movies, before.movies],
    ['Series', s.series, before.series],
  ]
  return (
    <div className="card">
      <h2 className="card-label">Compared with {last}</h2>
      <div className="review-compare">
        {rows.map(([label, now, was]) => (
          <p key={label}>
            <span>{label}</span>
            <strong>
              {grouped(now)}
              <b className={tone(now - was)}>{signed(now - was)}</b>
            </strong>
          </p>
        ))}
      </div>
      <p className="review-sentence">
        {sentence(s.movies - before.movies, s.hours - before.hours)}
      </p>
    </div>
  )
}

// Opens on your latest year. The chips switch years, and the share button
// turns the year into a picture. The comparison needs the year before, so
// your first year has none.
export default function YearReview({ watches, minutes, titles }) {
  const isOwner = useOwner()
  const [picked, setPicked] = useState(null)
  const [sharing, setSharing] = useState(false)
  const [note, setNote] = useState('')
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()

  if (years.length === 0) return <p className="note">No watches logged yet.</p>

  const year = years.includes(picked) ? picked : years[0]
  const last = String(Number(year) - 1)
  const summary = (y) =>
    summarise(
      watches.filter((w) => watchDate(w).startsWith(y)),
      minutes,
      titles,
    )
  const s = summary(year)
  const before = years.includes(last) ? summary(last) : null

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
    } catch (error) {
      setNote(shareFailure(error))
    }
    setSharing(false)
  }

  return (
    <div className="year-review">
      <div className="review-top">
        <Toggle
          segmented
          view={year}
          onChange={pick}
          options={years.map((y) => ({ id: y, label: y }))}
        />
        {isOwner && (
          <button type="button" className="review-share" disabled={sharing} onClick={share}>
            <Icon name="share" size={16} />
            Share image
          </button>
        )}
      </div>
      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}

      <div className="review-layout">
        <RecapCard year={year} s={s} />
        <PhoneCard year={year} s={s} />
        <div className="review-side">
          <MonthsCard s={s} />
          {before && <CompareCard s={s} before={before} last={last} />}
        </div>
      </div>

      <DroppedCard year={year} data={droppedIn(watches, year, titles)} />
    </div>
  )
}
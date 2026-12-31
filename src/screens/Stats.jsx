import { fetchGuestRatings } from '../guestData'
import { useOwner } from '../owner'
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import Toggle from '../Toggle'
import DroppedCard from '../DroppedCard'
import Poster from '../Poster'
import { ChoiceSheet } from '../ChoiceSheet'
import { FilterButton } from '../Filters'
import { CompareCard, MonthsCard } from '../YearCards'
import TitleDetails from '../TitleDetails'
import { fetchAll, fetchLibrary } from '../fetchAll'
import Icon from '../Icon'
import { watchDate } from '../watchDate'
import Rewatch from './Rewatch'
import TopRated from './TopRated'
import { inYear, ratingSpread, ratingThemeColour } from '../topRated'
import { droppedIn } from '../dropped'
import { useShare } from '../useShare'
import { shareYear } from '../shareYear'
import { summarise, summariseAll } from '../statsSummary'
import { formatNumber } from '../format'
import { titleMap, minutesMap } from '../lookups'

// The hours first, then a card each for movies and series
function Totals({ s, year, before, last }) {
  const kinds = [
    {
      label: 'Movies', colour: 'var(--blue)', hours: s.movieHours, many: s.movies,
      // movies count every rewatch
      again: `${formatNumber(s.movieRewatches)} ${s.movieRewatches === 1 ? 'rewatch' : 'rewatches'}`,
      favourite: s.favourites.find((f) => f.type === 'movie'),
    },
    {
      label: 'Series', colour: 'var(--series)', hours: s.seriesHours, many: s.series,
      // series count different shows, so it is worded differently
      again: `${formatNumber(s.seriesRewatched)} rewatched`,
      favourite: s.favourites.find((f) => f.type === 'series'),
    },
  ]

  const total = (
      <div className="card total-card">
        <p className="card-label">{year ? `Total time \u00b7 ${year}` : 'Total time'}</p>
        <p className="total-hours">
          <strong>{formatNumber(s.hours)}</strong> {s.hours === 1 ? 'hour' : 'hours'}
        </p>
        <p className="month-kinds">
          {kinds.map((k) => (
            <span key={k.label}>
              {k.label} {formatNumber(k.hours, year ? 0 : 1)}h
            </span>
          ))}
        </p>
        {before && <CompareCard s={s} before={before} last={last} />}
      </div>
  )

  return (
    <>
      {/* a year puts its months under the hours, so neither sits half empty */}
      {year ? (
        <div className="year-main">
          {total}
          <MonthsCard s={s} />
        </div>
      ) : (
        total
      )}
      {kinds.map((k) => (
        <div key={k.label} className="card kind-card">
          <p className="card-label kind-name">
            <i style={{ background: k.colour }} />
            {k.label}
          </p>
          <p className="kind-count">
            <strong>{formatNumber(k.many)}</strong>{' '}
            {k.label === 'Movies' && k.many === 1 ? 'movie' : k.label.toLowerCase()}
          </p>
          <p className="kind-again">{k.again}</p>
          {k.favourite && (
            <div className="kind-favourite">
              <Poster path={k.favourite.poster} title={k.favourite.name} />
              <p>
                <span>Favorite</span>
                <strong>{k.favourite.name}</strong>
                <b style={{ color: ratingThemeColour(k.favourite.rating) }}>{k.favourite.rating}</b>
              </p>
            </div>
          )}
        </div>
      ))}
    </>
  )
}

// Hours of finished watches in each year, the latest six
function yearHours(watches, minutes) {
  const years = new Map()
  for (const w of watches) {
    if (w.watch_status !== 'Finished') continue
    const year = watchDate(w).slice(0, 4)
    years.set(year, (years.get(year) ?? 0) + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0))
  }
  return [...years].sort(([a], [b]) => b.localeCompare(a)).slice(0, 6)
}

// A half point as words: "7.0 to 7.4", "7.5 to 7.9", and 10 on its own
function halfRange(i) {
  const from = 1 + i / 2
  return from === 10 ? '10' : `${from.toFixed(1)} to ${(from + 0.4).toFixed(1)}`
}

const SPREAD_KINDS = [
  { id: 'both', label: 'Both' },
  { id: 'movie', label: 'Movies' },
  { id: 'series', label: 'Series' },
]

// How many titles fall in each half point. The two halves of a number sit
// together over it, and only the odd numbers are written
function RatingSpread({ watches }) {
  const [kind, setKind] = useState('both')
  const counts = ratingSpread(watches, kind === 'both' ? undefined : [kind])
  const most = Math.max(...counts)
  const pairs = Array.from({ length: 10 }, (_, n) => ({
    number: n + 1,
    halves: counts.slice(n * 2, n * 2 + 2).map((count, h) => ({ count, at: n * 2 + h })),
  }))

  return (
    <div className="card spread-card">
      <h2 className="card-label">Rating spread</h2>
      <div className="card-head spread-kinds">
        <Toggle view={kind} onChange={setKind} options={SPREAD_KINDS} />
      </div>
      {most === 0 ? (
        <p className="note">No ratings yet.</p>
      ) : (
        <>
          <p className="takeaway">You rate {halfRange(counts.indexOf(most))} most often</p>
          <ul className="spread-bars">
            {pairs.map(({ number, halves }) => (
              <li
                key={number}
                style={{ flexGrow: halves.length }}
                aria-label={halves
                  .map(({ count, at }) => `Rated ${halfRange(at)}: ${count}`)
                  .join(', ')}
              >
                <span className="spread-halves" aria-hidden="true">
                  {halves.map(({ count, at }) => (
                    <span key={at} className={count === most ? 'spread-half top' : 'spread-half'}>
                      <span>{count > 0 && count}</span>
                      <span className="spread-bar" style={{ '--share': count / most }} />
                    </span>
                  ))}
                </span>
                <span className="spread-rating" aria-hidden="true">
                  {number % 2 === 1 && number}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// One bar a year, the newest first
function HoursByYear({ years }) {
  const most = Math.max(1, ...years.map(([, mins]) => mins))
  return (
    <div className="card years-card">
      <h2 className="card-label">Hours by year</h2>
      <ul className="hours-years">
        {years.map(([year, mins]) => (
          <li key={year}>
            <span>{year}</span>
            <span className="hours-track">
              <span style={{ width: `${(mins / most) * 100}%` }} />
            </span>
            <span>{formatNumber(Math.round(mins / 60))}h</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Totals, movies and series for both views. All time ends with the hours by
// year; a year has its months, the year before and what was dropped.
function Cards({ data, titles, year }) {
  const { watches, minutes } = data
  const summary = (y) => summarise(inYear(watches, y), minutes, titles)
  const s = year ? summary(year) : summariseAll(data.totals, watches, titles)
  const last = year && String(Number(year) - 1)
  const before = year && inYear(watches, last).length > 0 ? summary(last) : null

  return (
    <div className="stats-grid">
      <Totals s={s} year={year} before={before} last={last} />
      <RatingSpread watches={inYear(watches, year)} />
      {!year && <HoursByYear years={yearHours(watches, minutes)} />}
      {year && <DroppedCard year={year} data={droppedIn(watches, year, titles)} />}
    </div>
  )
}

export default function Stats({ active }) {
  const isOwner = useOwner()
  const [picked, setView] = useState('stats')
  // visitors only get the Rankings
  const view = isOwner ? picked : 'top'
  const [data, setData] = useState(null)
  const [titles, setTitles] = useState(new Map())
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  // '' is all time
  const [year, setYear] = useState('')
  const [choosing, setChoosing] = useState(false)
  const { sharing, note, setNote, share } = useShare()
  const changes = useWatchChanges()

  if (active && !visited) setVisited(true)

  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        return
      }
      if (!isOwner) {
        const [movies, series] = await Promise.all([
          fetchLibrary('guest_movies', 'movie_code, title, poster_path, year_released'),
          fetchLibrary('guest_series', 'series_code, title, poster_path, year_released'),
        ])
        const byKey = titleMap(movies.data ?? [], series.data ?? [])
        const ratings = await fetchGuestRatings(byKey)
        const failed = movies.error || series.error || ratings.error
        if (failed) {
          setError(failed.message)
          return
        }
        setTitles(byKey)
        setData({ watches: ratings.data })
        return
      }
      const results = await Promise.all([
        supabase.from('lifetime_totals').select('*').order('media_type'),
        fetchAll('watch_history'),
        fetchAll('watch_minutes'),
        fetchLibrary('library_movies', 'movie_code, title, poster_path, year_released, country, runtime_mins, genres, seen_before_logging'),
        fetchLibrary('library_series', 'series_code, title, poster_path, year_released, country, genres, total_seasons'),
      ])
      const failed = results.find((r) => r.error)
      if (failed) {
        setError(failed.error.message)
        return
      }
      const [totals, watches, minutes, movies, series] = results.map(
        (r) => r.data,
      )
      setTitles(titleMap(movies, series))
      setData({
        totals,
        watches,
        minutes: minutesMap(minutes),
      })
    }
    load()
  }, [visited, changes, isOwner])

  const years = [...new Set((data?.watches ?? []).map((w) => watchDate(w).slice(0, 4)))]
    .sort()
    .reverse()

  function sharePicture() {
    const s = year
      ? summarise(inYear(data.watches, year), data.minutes, titles)
      : summariseAll(data.totals, data.watches, titles)
    share(() => shareYear(year, s))
  }

  function pickYear(next) {
    setYear(next)
    setNote('')
  }

  return (
    <section className="stats">
      <div className="screen-head">
        <h1 className="sr-only">{isOwner ? 'Stats' : 'Rankings'}</h1>
        {isOwner && (
          <Toggle
            view={view}
            onChange={setView}
            options={[
              { id: 'stats', label: 'Overview' },
              { id: 'top', label: 'Rankings' },
              { id: 'rewatch', label: 'Rewatch' },
            ]}
          />
        )}
        {view === 'stats' && data && (
          <div className="stats-actions">
            <FilterButton name="Year" filtered={year !== ''} onClick={() => setChoosing(true)} />
            <button
              type="button"
              className="icon-button"
              aria-label="Share image"
              disabled={sharing}
              onClick={sharePicture}
            >
              <Icon name="share" size={18} />
            </button>
          </div>
        )}
      </div>

      {view === 'stats' && note && (
        <p className="note" role="status">
          {note}
        </p>
      )}
      {view === 'stats' && choosing && (
        <ChoiceSheet
          groups={[
            {
              label: 'Year',
              name: 'Year',
              value: year,
              onChange: pickYear,
              options: [{ id: '', label: 'All time' }, ...years.map((y) => ({ id: y, label: y }))],
            },
          ]}
          onClose={() => setChoosing(false)}
        />
      )}

      {open && <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />}

      {view !== 'rewatch' && error && <p className="note note-error">{error}</p>}
      {view !== 'rewatch' && !error && !data && <p className="note">Loading...</p>}

      {data && view === 'stats' && <Cards data={data} titles={titles} year={year} />}
      {data && view === 'top' && (
        <TopRated watches={data.watches} titles={titles} onOpen={setOpen} />
      )}
      {/* Rewatch loads its own data, so it does not wait for the rest */}
      {view === 'rewatch' && <Rewatch />}
    </section>
  )
}

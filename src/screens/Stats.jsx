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
import { Screens, WatchTypes } from '../WatchHabits'
import TitleDetails from '../TitleDetails'
import { fetchAll, fetchLibrary } from '../fetchAll'
import Icon from '../Icon'
import { watchDate } from '../watchDate'
import Rewatch from './Rewatch'
import TopRated from './TopRated'
import { inYear, ratingThemeColour, topRated } from '../topRated'
import { droppedIn } from '../dropped'
import { useShare } from '../useShare'
import { shareYear } from '../shareYear'
import { bingePatterns, genreRatings, summarise, summariseAll, monthName } from '../statsSummary'
import { formatNumber } from '../format'
import { titleMap, minutesMap } from '../lookups'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayIndex = (day) => DAYS.indexOf(String(day).trim().slice(0, 3))
// A genre needs this many ratings before it is ranked
const MIN_RATED = 3

const FULL_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]
const TOP_GENRES = 5

// Hours finished in each month of the latest year in these watches, under the total.
// For all time that is this year so far; for a picked year it is that year.
function monthlyHours(watches, minutes) {
  const done = watches.filter((w) => w.watch_status === 'Finished')
  if (done.length === 0) return null
  const year = done.map((w) => watchDate(w).slice(0, 4)).sort().at(-1)
  const hours = Array(12).fill(0)
  for (const w of done) {
    const date = watchDate(w)
    if (date.startsWith(year)) {
      hours[Number(date.slice(5, 7)) - 1] += (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0) / 60
    }
  }
  return { year, hours }
}

// The year is named for all time; a picked year is already in the card's title
function MonthBars({ months, named }) {
  const most = Math.max(1, ...months.hours)
  return (
    <div className="total-months">
      <p>Hours by month{named && ` \u00b7 ${months.year}`}</p>
      <ul>
        {months.hours.map((h, i) => (
          <li key={i} aria-label={`${monthName(i + 1)}: ${Math.round(h)} hours`}>
            <span style={{ height: `${(h / most) * 48}px` }} />
            {monthName(i + 1)[0]}
          </li>
        ))}
      </ul>
    </div>
  )
}

// The hours first, then a card each for movies and series
function Totals({ s, year, months }) {
  const kinds = [
    {
      label: 'Movies', colour: 'var(--blue)', hours: s.movieHours, many: s.movies,
      watches: s.movieWatches ?? s.movies, rewatches: s.movieRewatches,
      average: s.movie.average, favourite: s.favourites.find((f) => f.type === 'movie'),
    },
    {
      label: 'Series', colour: 'var(--series)', hours: s.seriesHours, many: s.series,
      watches: s.seasons, rewatches: s.seriesRewatched,
      average: s.show.average, favourite: s.favourites.find((f) => f.type === 'series'),
    },
  ]

  return (
    <>
      <div className="card total-card">
        <p className="card-label">{year ? `Total time \u00b7 ${year}` : 'Total time'}</p>
        <p className="total-hours">
          <strong>{formatNumber(s.hours)}</strong> {s.hours === 1 ? 'hour' : 'hours'}
        </p>
        {months && <MonthBars months={months} named={!year} />}
        <div className="split-bar" role="img" aria-label="Movie hours and series hours">
          {kinds.map((k) => (
            <span key={k.label} style={{ flex: k.hours }} />
          ))}
        </div>
        <p className="month-kinds">
          {kinds.map((k) => (
            <span key={k.label}>
              {k.label} {formatNumber(k.hours, year ? 0 : 1)}h
            </span>
          ))}
        </p>
      </div>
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
          <dl>
            <dt>Watches</dt>
            <dd>{formatNumber(k.watches)}</dd>
            {/* all time counts each season, a year counts each series */}
            <dt>{k.label === 'Series' && !year ? 'Seasons rewatched' : 'Rewatches'}</dt>
            <dd>{formatNumber(k.rewatches)}</dd>
            <dt>Avg rating</dt>
            <dd>{k.average === null ? '-' : k.average.toFixed(1)}</dd>
          </dl>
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

// The best five first. "Show all" adds the rest and how many were rated.
function Genres({ genres }) {
  const [type, setType] = useState('Movie')
  const [all, setAll] = useState(false)
  const mine = genres
    .filter((g) => g.media_type === type)
    .sort((a, b) => b.avg_rating - a.avg_rating || b.total_rated - a.total_rated)
  const ranked = mine.filter((g) => g.total_rated >= MIN_RATED)
  const few = mine.filter((g) => g.total_rated < MIN_RATED)
  const shown = all ? ranked : ranked.slice(0, TOP_GENRES)

  return (
    <div className="card genres-card">
      <div className="card-head">
        <h2 className="card-label">
          Top genres <span className="card-label-soft">by avg rating</span>
        </h2>
        <Toggle
          view={type}
          onChange={setType}
          options={[
            { id: 'Movie', label: 'Movies' },
            { id: 'Series', label: 'Series' },
          ]}
        />
      </div>
      {ranked.length === 0 && <p className="note">Not enough ratings yet.</p>}
      <ul className="genre-list">
        {shown.map((g) => (
          <li key={g.genre}>
            <span>
              {g.genre} <span className="genre-count">({g.total_rated})</span>
            </span>
            <span className="genre-line" aria-hidden="true">
              <span style={{ width: `${Math.min(100, g.avg_rating * 10)}%` }} />
            </span>
            <span className="genre-value">{Number(g.avg_rating).toFixed(1)}</span>
          </li>
        ))}
      </ul>
      {all && few.length > 0 && (
        <p className="note">
          Too few to rank: {few.map((g) => `${g.genre} (${g.total_rated})`).join(', ')}
        </p>
      )}
      {(ranked.length > TOP_GENRES || few.length > 0) && (
        <button
          type="button"
          className="more-link"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'Show fewer' : 'Show all genres'}
          <Icon name={all ? 'chevronDown' : 'chevronRight'} size={16} />
        </button>
      )}
    </div>
  )
}

// A column for each day, the busiest in green. Tap one for its figures.
function Binges({ binges }) {
  const [picked, setPicked] = useState(null)
  const days = [...binges].sort((a, b) => dayIndex(a.day_short) - dayIndex(b.day_short))
  const most = Math.max(0, ...days.map((d) => Number(d.binge_count)))
  const chosen = days.find((d) => d.day_short === picked)

  return (
    <div className="card binge-card">
      <h2 className="card-label" aria-live="polite">
        Binge days
        {chosen && (
          <span className="card-label-soft">
            {FULL_DAYS[dayIndex(chosen.day_short)]}: {chosen.binge_count} ({Math.round(chosen.share_pct)}%)
          </span>
        )}
      </h2>
      {most === 0 ? (
        <p className="note">No binges logged yet.</p>
      ) : (
        <>
          <p className="takeaway">
            You start most binges on{' '}
            {FULL_DAYS[dayIndex(days.find((d) => Number(d.binge_count) === most).day_short)]}
          </p>
          <div className="binge-chart">
            {days.map((d) => (
              <button
                key={d.day_short}
                type="button"
                className={Number(d.binge_count) === most ? 'top' : undefined}
                aria-label={`${d.day_short}: ${d.binge_count}`}
                aria-pressed={picked === d.day_short}
                onClick={() => setPicked(picked === d.day_short ? null : d.day_short)}
              >
                <span
                  className="binge-column"
                  style={{ height: `calc((100% - 32px) * ${Number(d.binge_count) / most})` }}
                />
                {d.day_short[0]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// Hours of finished watches each year, movies in blue under series in green.
// The line above describes one year; tap a column to switch to it.
function HoursByYear({ watches, minutes }) {
  const [picked, setPicked] = useState(null)
  const years = new Map()
  for (const w of watches) {
    if (w.watch_status !== 'Finished') continue
    const year = watchDate(w).slice(0, 4)
    if (!years.has(year)) years.set(year, { movie: 0, series: 0 })
    years.get(year)[w.media_type] += minutes.get(`${w.media_type}-${w.log_id}`) ?? 0
  }
  // the last six years with anything, oldest first
  const all = [...years].sort(([a], [b]) => a.localeCompare(b))
  const shown = all.slice(-6)
  // older years are left out, so say so
  const capped = all.length > shown.length
  const most = Math.max(1, ...shown.map(([, y]) => y.movie + y.series))

  // Whole hours. Series hours are the total minus movie hours, so the two
  // parts always add up to the number on the column.
  const split = (y) => {
    const total = Math.round((y.movie + y.series) / 60)
    const movie = Math.round(y.movie / 60)
    return { total, movie, series: total - movie }
  }

  // the latest year is described until you tap another
  const chosen = shown.find(([year]) => year === picked) ?? shown.at(-1)
  const parts = chosen && split(chosen[1])

  return (
    <div className="card years-card">
      {/* older years are left out, so say so; hidden until then */}
      <h2 className="card-label">
        Year by year
        {capped && <span className="card-label-soft">last 6 years</span>}
      </h2>
      {shown.length === 0 ? (
        <p className="note">Nothing finished yet.</p>
      ) : (
        <>
          {/* the coloured words double as the key for the bars */}
          <div className="years-summary" aria-live="polite">
            <p className="years-split">
              <span style={{ color: 'var(--blue-text)' }}>{formatNumber(parts.movie)}h movies</span>
              {' \u00b7 '}
              <span style={{ color: 'var(--accent-text)' }}>{formatNumber(parts.series)}h series</span>
            </p>
          </div>
          <ul className="year-rows">
            {shown.map(([year, y]) => {
              const { total, movie, series } = split(y)
              return (
                <li key={year}>
                  <button
                    type="button"
                    className="year-row"
                    aria-label={`${year}: ${total} hours, ${movie} movie hours, ${series} series hours`}
                    aria-pressed={chosen[0] === year}
                    onClick={() => setPicked(year)}
                  >
                    <span>{year}</span>
                    <span className="year-track">
                      <span
                        className="year-fill"
                        style={{ width: `${((y.movie + y.series) / most) * 100}%` }}
                      >
                        <span style={{ flex: y.movie, background: 'var(--blue)' }} />
                        <span style={{ flex: y.series, background: 'var(--series)' }} />
                      </span>
                    </span>
                    <span>{formatNumber(total)}h</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

// Every title once, scored the same way as Rankings: the latest rating of
// each movie or season, and a series gets the average of its seasons
function titleRatings(watches) {
  return ['movie', 'series'].flatMap((type) =>
    topRated(watches, type, false, Infinity).map((t) => t.average),
  )
}

// How many titles got each rating, rounded to a whole number from 1 to 10
function RatingSpread({ watches }) {
  const counts = Array(10).fill(0)
  for (const rating of titleRatings(watches)) {
    const at = Math.min(10, Math.max(1, Math.round(rating)))
    counts[at - 1] += 1
  }
  const most = Math.max(...counts)

  return (
    <div className="card spread-card">
      <h2 className="card-label">Rating habits</h2>
      {most === 0 ? (
        <p className="note">No ratings yet.</p>
      ) : (
        <>
          <p className="takeaway">You rate {counts.indexOf(most) + 1} most often</p>
          <ul className="spread-bars">
            {counts.map((n, i) => (
              <li
                key={i}
                className={n === most ? 'top' : undefined}
                aria-label={`Rated ${i + 1}: ${n}`}
              >
                <span className="spread-count" aria-hidden="true">
                  {n > 0 && n}
                </span>
                <span className="spread-bar" style={{ '--share': n / most }} />
                <span className="spread-rating" aria-hidden="true">
                  {i + 1}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// The same cards for all time and for one year. All time ends with the hours
// by year; a year has its months, the year before and what was dropped.
function Cards({ data, titles, year }) {
  const { watches, minutes } = data
  const mine = inYear(watches, year)
  const summary = (y) => summarise(inYear(watches, y), minutes, titles)
  const s = year ? summary(year) : summariseAll(data.totals, watches, titles)
  const last = year && String(Number(year) - 1)
  const before = year && inYear(watches, last).length > 0 ? summary(last) : null

  return (
    <div className="stats-grid">
      <Totals s={s} year={year} months={monthlyHours(mine, minutes)} />
      <Screens watches={mine} />
      <WatchTypes watches={mine} />
      <Genres genres={year ? genreRatings(mine, watches, titles) : data.genres} />
      <Binges binges={year ? bingePatterns(mine) : data.binges} />
      {!year && <HoursByYear watches={watches} minutes={minutes} />}
      <RatingSpread watches={mine} />
      {year && <MonthsCard s={s} />}
      {before && <CompareCard s={s} before={before} last={last} />}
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
        supabase.from('genre_ratings').select('*'),
        supabase.from('binge_patterns').select('*'),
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
      const [totals, genres, binges, watches, minutes, movies, series] = results.map(
        (r) => r.data,
      )
      setTitles(titleMap(movies, series))
      setData({
        totals,
        genres,
        binges,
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

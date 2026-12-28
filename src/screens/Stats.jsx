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
import { DEVICES, WATCH_TYPES, shares } from '../WatchHabits'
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
import { formatAverage, formatNumber } from '../format'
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
function Totals({ s, year, months, before, last }) {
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

  const total = (
      <div className="card total-card">
        <p className="card-label">{year ? `Total time \u00b7 ${year}` : 'Total time'}</p>
        <p className="total-hours">
          <strong>{formatNumber(s.hours)}</strong> {s.hours === 1 ? 'hour' : 'hours'}
        </p>
        {months && <MonthBars months={months} named />}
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
        <dl>
          <dt>{k.label === 'Series' ? 'Seasons' : 'Viewings'}</dt>
          <dd>{formatNumber(k.watches)}</dd>
          <dt>Rewatched</dt>
          <dd>{formatNumber(k.rewatches)}</dd>
          <dt>Avg rating</dt>
          <dd>{k.average === null ? '-' : formatAverage(k.average)}</dd>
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
            <span className="genre-value">{formatAverage(g.avg_rating)}</span>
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

// What used to take a chart each, said in a line each
function Habits({ watches, binges, years }) {
  const top = (type, field, options) => {
    const list = shares(watches.filter((w) => w.media_type === type), field, options)
    return list.sort((a, b) => b.count - a.count)[0]
  }
  const movie = top('movie', 'device', DEVICES)
  const series = top('series', 'device', DEVICES)
  const style = top('series', 'watch_type', WATCH_TYPES)
  const most = Math.max(0, ...binges.map((d) => Number(d.binge_count)))
  // days level at the top are all named
  const days = [...binges]
    .filter((d) => most > 0 && Number(d.binge_count) === most)
    .sort((a, b) => dayIndex(a.day_short) - dayIndex(b.day_short))
    .map((d) => FULL_DAYS[dayIndex(d.day_short)])

  const lines = [
    movie && ['Movies on', `${movie.id}, ${movie.percent}%`],
    series && ['Series on', `${series.id}, ${series.percent}%`],
    style && ['Style', `${style.id}, ${style.percent}%`],
    days.length > 0 && ['Binges start', new Intl.ListFormat('en-GB').format(days)],
    ...years.map(([year, mins]) => [year, `${formatNumber(Math.round(mins / 60))}h`]),
  ].filter(Boolean)

  return (
    <div className="card habits-card">
      <h2 className="card-label">Your habits</h2>
      {lines.length === 0 ? (
        <p className="note">Nothing logged yet.</p>
      ) : (
        <dl className="habit-lines">
          {lines.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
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
      <Totals
        s={s}
        year={year}
        months={year ? null : monthlyHours(mine, minutes)}
        before={before}
        last={last}
      />
      <Habits
        watches={mine}
        binges={year ? bingePatterns(mine) : data.binges}
        years={year ? [] : yearHours(watches, minutes)}
      />
      {/* two charts at most: the year's months above, and the ratings */}
      <Genres genres={year ? genreRatings(mine, watches, titles) : data.genres} />
      <RatingSpread watches={mine} />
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

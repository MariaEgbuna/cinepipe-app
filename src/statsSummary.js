// The sums behind the Stats page, for one year or for all time.
import { formatRating } from './format'
import { topRated } from './topRated'
import { watchDate } from './watchDate'

export const monthName = (month) =>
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
export function favourites(watches, titles) {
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

// The screens a picture names, in the order it names them
const DEVICES = ['Phone', 'Laptop', 'Both']

export const averageOf = (rated) =>
  rated.length ? rated.reduce((sum, w) => sum + Number(w.rating), 0) / rated.length : null

// What the picture says about movies or series on their own: the average of
// their ratings, and how many finished watches (movies, or seasons) were on
// each screen
function kindOf(watches, finished, type) {
  const mine = finished.filter((w) => w.media_type === type)
  return {
    average: averageOf(watches.filter((w) => w.media_type === type && w.rating !== null)),
    screens: DEVICES.map((device) => ({ device, n: mine.filter((w) => w.device === device).length }))
      .filter((screen) => screen.n > 0),
  }
}

// Everything the cards and the picture say about one year's watches
export function summarise(watches, minutes, titles) {
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const rated = watches.filter((w) => w.rating !== null)
  const minutesOf = (list) =>
    list.reduce((sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0), 0)
  const mins = minutesOf(finished)
  const movieMins = minutesOf(finished.filter((w) => w.media_type === 'movie'))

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
    // series hours are what is left, so the two always add up to the total
    movieHours: Math.round(movieMins / 60),
    seriesHours: Math.round(mins / 60) - Math.round(movieMins / 60),
    // finished seasons, the "Watches" of the Series card
    seasons: finished.filter((w) => w.media_type === 'series').length,
    average: averageOf(rated),
    movie: kindOf(watches, finished, 'movie'),
    show: kindOf(watches, finished, 'series'),
    busiest: busiestMonths.map(monthName),
    busiestCount: most,
    // the movie and season split, only when one month is the busiest
    busiestSplit: busiestMonths.length === 1 ? splitOf(finished, busiestMonths[0], months) : null,
    months,
    favourites: favourites(watches, titles),
  }
}

const number = (t, field) => Number(t[field]) || 0

// The same shape as summarise, for All time. Counts are of finished watches,
// each movie or series once; hours come from the lifetime totals.
export function summariseAll(totals, watches, titles) {
  // the database says "Movies" and "Series"
  const find = (kind) =>
    totals.find((t) => String(t.media_type).toLowerCase().startsWith(kind)) ?? {}
  const movie = find('movie')
  const series = find('series')
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const movies = finished.filter((w) => w.media_type === 'movie')
  const seasons = finished.filter((w) => w.media_type === 'series')
  const different = (list) => new Set(list.map((w) => w.code)).size

  return {
    movies: different(movies),
    series: different(seasons),
    movieWatches: movies.length,
    seasons: seasons.length,
    movieRewatches: movies.filter((w) => w.is_rewatch).length,
    seriesRewatched: different(seasons.filter((w) => w.is_rewatch)),
    movieHours: number(movie, 'hours'),
    seriesHours: number(series, 'hours'),
    hours: Math.round(number(movie, 'hours') + number(series, 'hours')),
    average: averageOf(watches.filter((w) => w.rating !== null)),
    movie: kindOf(watches, finished, 'movie'),
    show: kindOf(watches, finished, 'series'),
    // the year of the first watch, for the picture's title
    since: watches.map((w) => watchDate(w).slice(0, 4)).filter((y) => /^\d{4}$/.test(y)).sort()[0],
    // there is no busiest month across all the years
    busiest: [],
    favourites: favourites(watches, titles),
  }
}

// Top genres for some of the watches, counted the way the database view does
// it: rated watches, rewatches left out, except the first log of a movie that
// was seen before logging began. all is every watch, to find that first log.
export function genreRatings(watches, all, titles) {
  const firstLog = new Map()
  for (const w of all) {
    if (w.media_type !== 'movie') continue
    firstLog.set(w.code, Math.min(w.log_id, firstLog.get(w.code) ?? Infinity))
  }

  const genres = new Map()
  for (const w of watches) {
    if (w.rating === null) continue
    const title = titles.get(`${w.media_type}:${w.code}`)
    const preLogged =
      w.media_type === 'movie' && title?.seen_before_logging && w.log_id === firstLog.get(w.code)
    if (w.is_rewatch && !preLogged) continue

    const media_type = w.media_type === 'movie' ? 'Movie' : 'Series'
    for (const genre of title?.genres ?? []) {
      const key = `${media_type}:${genre}`
      if (!genres.has(key)) genres.set(key, { media_type, genre, ratings: [] })
      genres.get(key).ratings.push(Number(w.rating))
    }
  }

  return [...genres.values()].map(({ media_type, genre, ratings }) => ({
    media_type,
    genre,
    total_rated: ratings.length,
    avg_rating: Math.round(averageOf(ratings.map((rating) => ({ rating }))) * 100) / 100,
  }))
}

// Binged series watches by the weekday they started, as the database view does
export function bingePatterns(watches) {
  const counts = Array(7).fill(0)
  for (const w of watches) {
    if (w.media_type !== 'series' || w.watch_type !== 'Binge') continue
    // getUTCDay counts from Sunday, this list from Monday
    counts[(new Date(String(w.start_date).slice(0, 10)).getUTCDay() + 6) % 7] += 1
  }
  const total = counts.reduce((sum, n) => sum + n, 0)

  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day_short, i) => ({
    day_short,
    binge_count: counts[i],
    share_pct: total ? (counts[i] / total) * 100 : 0,
  }))
}

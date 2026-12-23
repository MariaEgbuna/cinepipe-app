// The two lookups the screens build from the database rows

import { titleKey } from './listsData'

// "movie:CODE" or "series:CODE" -> the title
export const titleMap = (movies, series) =>
  new Map([
    ...movies.map((m) => [titleKey('movie', m.movie_code), m]),
    ...series.map((s) => [titleKey('series', s.series_code), s]),
  ])

// "movie-12" or "series-12" (the watch) -> minutes watched
export const minutesMap = (rows) =>
  new Map(rows.map((m) => [`${m.media_type}-${m.log_id}`, Number(m.minutes) || 0]))

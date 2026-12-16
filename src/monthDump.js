// The sums behind the monthly dump: what you finished in one month,
// one entry per movie or series, best rated first
import { newestFirst, watchDate } from './watchDate'

export function monthDump(watches, month, minutes, titles) {
  const finished = watches
    .filter((w) => w.watch_status === 'Finished' && watchDate(w).startsWith(month))
    .sort(newestFirst)

  const groups = new Map()
  for (const w of finished) {
    const key = `${w.media_type}:${w.code}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(w)
  }

  const items = [...groups].map(([key, rows]) => {
    const title = titles.get(key)
    // the newest rating of each movie or season; a series gets the average
    const ratings = new Map()
    for (const w of rows) {
      if (w.rating !== null && !ratings.has(w.season_no)) {
        ratings.set(w.season_no, Number(w.rating))
      }
    }
    const values = [...ratings.values()]
    const average = values.length
      ? values.reduce((sum, r) => sum + r, 0) / values.length
      : null
    return {
      key,
      type: rows[0].media_type,
      name: title?.title ?? rows[0].code,
      poster: title?.poster_path,
      rating: average === null ? null : Math.round(average * 10) / 10,
      seasons: [...new Set(rows.map((w) => w.season_no))]
        .filter((n) => n !== null)
        .sort((a, b) => a - b),
      // marked only when everything finished this month was a rewatch
      rewatch: rows.every((w) => w.is_rewatch),
      review: rows.find((w) => w.review)?.review ?? null,
    }
  })
  // unrated titles go last; equal ratings keep the newest first
  items.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))

  // the best of the month is one movie or one season, not a series average.
  // A tie goes to the most recent.
  let top = null
  for (const w of finished) {
    if (w.rating !== null && (!top || Number(w.rating) > Number(top.rating))) top = w
  }
  const best = top && {
    ...items.find((item) => item.key === `${top.media_type}:${top.code}`),
    season: top.season_no,
    // about this one watch, not everything finished for the title
    rewatch: top.is_rewatch,
    rating: Number(top.rating),
    review: top.review,
  }

  const mins = finished.reduce(
    (sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0),
    0,
  )
  return {
    hours: Math.round(mins / 60),
    movies: finished.filter((w) => w.media_type === 'movie').length,
    // different series, however many of their seasons were finished
    series: items.filter((item) => item.type === 'series').length,
    items,
    best,
  }
}

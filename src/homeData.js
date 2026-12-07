// The sums behind the Home page

// A watch belongs to the day it finished (or started, if there is no
// finish date), the same as the Diary and Year in review
export const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

// "2026-12" for a date, in your own time zone
function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// This month's totals. Until you finish or start something this month,
// last month's show instead. "Started" counts movies and seasons whose
// start date falls in the month, whatever became of them since.
export function monthSummary(watches, minutes, today = new Date()) {
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const finishedIn = (date) =>
    finished.filter((w) => watchDate(w).startsWith(monthKey(date)))
  const startedIn = (date) =>
    watches.filter((w) => String(w.start_date).startsWith(monthKey(date)))

  let date = new Date(today.getFullYear(), today.getMonth(), 1)
  let title = 'This month'
  if (finishedIn(date).length === 0 && startedIn(date).length === 0) {
    const before = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    if (finishedIn(before).length > 0 || startedIn(before).length > 0) {
      date = before
      title = 'Last month'
    }
  }

  const rows = finishedIn(date)
  const mins = rows.reduce(
    (sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0),
    0,
  )

  return {
    title,
    month: date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    movies: rows.filter((w) => w.media_type === 'movie').length,
    seasons: rows.filter((w) => w.media_type === 'series').length,
    hours: Math.round(mins / 60),
    started: startedIn(date).length,
  }
}

// The latest finished movies and seasons, newest first
export function recentlyFinished(watches, count = 3) {
  return watches
    .filter((w) => w.watch_status === 'Finished')
    .sort(
      (a, b) =>
        watchDate(b).localeCompare(watchDate(a)) ||
        String(b.start_date).localeCompare(String(a.start_date)) ||
        b.log_id - a.log_id,
    )
    .slice(0, count)
}
// Movies and seasons finished on today's date in earlier years, newest first.
// Three at most, so Home stays short.
export function onThisDay(watches, today = new Date(), count = 3) {
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return watches
    .filter((w) => {
      const date = watchDate(w)
      return (
        w.watch_status === 'Finished' &&
        date.slice(5) === `${month}-${day}` &&
        Number(date.slice(0, 4)) < today.getFullYear()
      )
    })
    .sort((a, b) => watchDate(b).localeCompare(watchDate(a)))
    .slice(0, count)
}
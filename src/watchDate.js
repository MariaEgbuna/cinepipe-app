// The one place that says when a watch belongs, and how watches are ordered

// A watch belongs to the day it finished (or started, if there is no finish date)
export const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

// Latest date first. On the same date, the one logged last comes first.
export const newestFirst = (a, b) =>
  watchDate(b).localeCompare(watchDate(a)) || b.log_id - a.log_id

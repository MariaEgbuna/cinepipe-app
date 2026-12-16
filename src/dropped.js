// The sums behind "Didn't make the cut" on Year in review.
// A drop is something I never got through. Stopping a rewatch of something
// already seen is listed on its own and counted in none of the numbers.
import { watchDate } from './watchDate'

const same = (a, b) =>
  a.media_type === b.media_type && a.code === b.code && a.season_no === b.season_no

// which of two watches came first
const order = (a, b) =>
  String(a.start_date).localeCompare(String(b.start_date)) || a.log_id - b.log_id

function isRewatch(watch, watches, title) {
  return (
    watch.is_rewatch ||
    (watch.media_type === 'movie' && title?.seen_before_logging) ||
    watches.some((w) => same(w, watch) && w.watch_status === 'Finished' && order(w, watch) < 0)
  )
}

// The year of the first time I picked it up again, or null
function cameBack(watch, watches) {
  const next = watches
    .filter((w) => same(w, watch) && w.watch_status !== 'Dropped' && order(w, watch) > 0)
    .sort(order)[0]
  return next ? String(next.start_date).slice(0, 4) : null
}

export function droppedIn(watches, year, titles) {
  const inYear = watches.filter((w) => watchDate(w).startsWith(year))
  // newest first, so each title shows its latest drop
  const drops = inYear
    .filter((w) => w.watch_status === 'Dropped')
    .sort((a, b) => watchDate(b).localeCompare(watchDate(a)) || b.log_id - a.log_id)

  const dropped = new Map()
  const rewatches = new Map()
  let episodes = 0

  for (const watch of drops) {
    const key = `${watch.media_type}:${watch.code}`
    const title = titles.get(key)
    const rewatch = isRewatch(watch, watches, title)
    if (!rewatch) episodes += Number(watch.episodes_watched) || 0

    const list = rewatch ? rewatches : dropped
    if (list.has(key)) continue
    list.set(key, {
      key,
      name: title?.title ?? watch.code,
      poster: title?.poster_path,
      type: watch.media_type,
      season: watch.season_no,
      watched: Number(watch.episodes_watched) || 0,
      total: watch.total_episodes,
      note: watch.review,
      back: rewatch ? null : cameBack(watch, watches),
    })
  }

  // every title tried for the first time: finished, or dropped
  const tried = new Set(dropped.keys())
  for (const w of inYear) {
    if (w.watch_status === 'Finished' && !w.is_rewatch) tried.add(`${w.media_type}:${w.code}`)
  }

  return {
    dropped: [...dropped.values()],
    rewatches: [...rewatches.values()],
    rate: tried.size ? Math.round((dropped.size / tried.size) * 100) : 0,
    episodes,
  }
}

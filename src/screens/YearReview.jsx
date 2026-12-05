// A watch belongs to the year and month it finished
// (or started, if there is no finish date)
const watchDate = (w) => String(w.end_date || w.start_date).slice(0, 10)

const monthName = (month) =>
  new Date(2000, Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'long' })

function summarise(watches, minutes) {
  const finished = watches.filter((w) => w.watch_status === 'Finished')
  const rated = watches.filter((w) => w.rating !== null)
  const mins = finished.reduce(
    (sum, w) => sum + (minutes.get(`${w.media_type}-${w.log_id}`) ?? 0),
    0,
  )

  const perMonth = new Map()
  for (const w of finished) {
    const m = watchDate(w).slice(5, 7)
    perMonth.set(m, (perMonth.get(m) ?? 0) + 1)
  }
  const most = Math.max(0, ...perMonth.values())

  return {
    movies: finished.filter((w) => w.media_type === 'movie').length,
    // different series, however many of their seasons you finished
    series: new Set(finished.filter((w) => w.media_type === 'series').map((w) => w.code))
      .size,
    rewatches: finished.filter((w) => w.is_rewatch).length,
    hours: Math.round(mins / 60),
    average: rated.length
      ? rated.reduce((sum, w) => sum + Number(w.rating), 0) / rated.length
      : null,
    busiest: [...perMonth]
      .filter(([, n]) => n === most)
      .map(([m]) => m)
      .sort()
      .map(monthName),
    busiestCount: most,
  }
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// One card for each year you logged something, newest first
export default function YearReview({ watches, minutes }) {
  const years = [...new Set(watches.map((w) => watchDate(w).slice(0, 4)))].sort().reverse()

  if (years.length === 0) return <p className="note">No watches logged yet.</p>

  return years.map((year) => {
    const s = summarise(
      watches.filter((w) => watchDate(w).startsWith(year)),
      minutes,
    )
    return (
      <section key={year} className="year-block">
        <h2>{year}</h2>
        <div className="year-card">
          <p className="year-hours">
            <strong>{s.hours}</strong> hours watched
          </p>
          <p>
            {[
              count(s.movies, 'movie', 'movies'),
              count(s.series, 'series', 'series'),
              count(s.rewatches, 'rewatch', 'rewatches'),
            ].join(' \u00b7 ')}
          </p>
          <p className="year-small">
            Avg {s.average === null ? '-' : s.average.toFixed(1)} {'\u00b7'} Busiest:{' '}
            {s.busiest.join(', ') || '-'}
            {s.busiestCount ? ` (${s.busiestCount})` : ''}
          </p>
        </div>
      </section>
    )
  })
}

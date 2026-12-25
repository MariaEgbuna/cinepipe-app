import { useState } from 'react'
import Toggle from './Toggle'

const DEVICES = [
  { id: 'Phone', colour: 'var(--accent)' },
  { id: 'Laptop', colour: 'var(--blue)' },
  { id: 'Both', colour: 'var(--yellow)' },
]

const WATCH_TYPES = [
  { id: 'Binge', phrase: 'binge' },
  { id: 'Casual', phrase: 'watch casually' },
  { id: 'Daily', phrase: 'watch daily' },
  { id: 'Batch', phrase: 'watch in batches' },
  { id: 'Live', phrase: 'watch live' },
  { id: 'Background', phrase: 'watch in the background' },
]

// How many watches have each value, with whole percentages that add up to 100
function shares(watches, field, options) {
  const counted = options.map((o) => ({
    ...o,
    count: watches.filter((w) => w[field] === o.id).length,
  }))
  const total = counted.reduce((sum, o) => sum + o.count, 0)
  if (total === 0) return []

  const exact = counted.map((o) => (o.count / total) * 100)
  const percents = exact.map(Math.floor)
  // hand the points lost to rounding down to the largest remainders
  const spare = 100 - percents.reduce((sum, p) => sum + p, 0)
  exact
    .map((value, i) => [value - percents[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, spare)
    .forEach(([, i]) => (percents[i] += 1))

  return counted.map((o, i) => ({ ...o, percent: percents[i] }))
}

const leaders = (list) => {
  const most = Math.max(...list.map((o) => o.count))
  return list.filter((o) => o.count === most)
}

// A pie of the devices, for movie watches or series seasons
export function Screens({ watches }) {
  const [type, setType] = useState('movie')
  const list = shares(
    watches.filter((w) => w.media_type === type),
    'device',
    DEVICES,
  )

  // each slice starts where the ones before it end
  const slices = list.map((d, i) => {
    const start = list.slice(0, i).reduce((sum, o) => sum + o.percent, 0)
    return `${d.colour} ${start}% ${start + d.percent}%`
  })
  const top = list.length > 0 ? leaders(list).map((d) => d.id) : []

  return (
    <div className="card screens-card">
      <h2 className="card-label">Screens</h2>
      {list.length === 0 ? (
        <p className="note">No devices logged yet.</p>
      ) : (
        <p className="stats-line">
          {top.includes('Both') ? (
            <>
              You mostly watch on <b>{top.join(' and ').toLowerCase()}</b>
            </>
          ) : (
            <>
              You watch mostly on your <b>{top.join(' and ').toLowerCase()}</b>
            </>
          )}
        </p>
      )}
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'movie', label: 'Movies' },
          { id: 'series', label: 'Series' },
        ]}
      />
      {list.length > 0 && (
        <div className="screens-chart">
          <span
            className="screens-pie"
            style={{ background: `conic-gradient(${slices.join(', ')})` }}
            aria-hidden="true"
          />
          <ul className="screens-key">
            {list.map((d) => (
              <li key={d.id}>
                <i style={{ background: d.colour }} />
                {d.id} {d.percent}%
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// A column for each watch type, the most used first
export function WatchTypes({ watches }) {
  const list = shares(
    watches.filter((w) => w.media_type === 'series'),
    'watch_type',
    WATCH_TYPES,
  ).sort((a, b) => b.count - a.count)
  const top = list.length > 0 ? leaders(list) : []
  const most = list[0]?.count

  return (
    <div className="card types-card">
      <h2 className="card-label">How you watch series</h2>
      {list.length === 0 ? (
        <p className="note">No series logged yet.</p>
      ) : (
        <>
          <p className="stats-line">
            Most of the time, you <b>{top.map((t) => t.phrase).join(' and ')}</b>
          </p>
          <ul className="types-chart">
            {list.map((t) => (
              <li key={t.id} className={t.count === most ? 'top' : undefined}>
                <span className="types-percent">{t.percent}%</span>
                <span
                  className="types-column"
                  style={{ height: `calc((100% - 48px) * ${t.percent / list[0].percent})` }}
                />
                <span className="types-name">{t.id}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

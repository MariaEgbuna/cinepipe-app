import { useState } from 'react'
import Toggle from './Toggle'

const DEVICES = [
  { id: 'Phone', colour: 'var(--accent)' },
  { id: 'Laptop', colour: 'var(--blue)' },
  { id: 'Both', colour: 'var(--yellow)' },
]

const WATCH_TYPES = [
  { id: 'Binge' },
  { id: 'Casual' },
  { id: 'Daily' },
  { id: 'Batch' },
  { id: 'Live' },
  { id: 'Background' },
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

// A bar for each device, for movie watches or series seasons
export function Screens({ watches }) {
  const [type, setType] = useState('movie')
  const list = shares(
    watches.filter((w) => w.media_type === type),
    'device',
    DEVICES,
  )

  const top = [...list].sort((a, b) => b.count - a.count)[0]

  return (
    <div className="card screens-card">
      <h2 className="card-label">Where you watch</h2>
      {list.length === 0 && <p className="note">No devices logged yet.</p>}
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'movie', label: 'Movies' },
          { id: 'series', label: 'Series' },
        ]}
      />
      {top && (
        <>
          <p className="takeaway">
            Mostly on {top.id === 'Both' ? 'both' : `your ${top.id.toLowerCase()}`}
          </p>
          <Bars list={list} top={top.id} />
        </>
      )}
    </div>
  )
}

// A sideways bar for each share, easy to compare and to read on a phone
function Bars({ list, top }) {
  return (
    <ul className="share-bars">
      {list.map((o) => (
        <li key={o.id}>
          <span>{o.id}</span>
          <span className="share-track" aria-hidden="true">
            <span
              style={{
                width: `${o.percent}%`,
                background: o.colour ?? (o.id === top ? 'var(--accent)' : 'var(--muted)'),
              }}
            />
          </span>
          <span>{o.percent}%</span>
        </li>
      ))}
    </ul>
  )
}

// A bar for each watch type, the most used first
export function WatchTypes({ watches }) {
  const list = shares(
    watches.filter((w) => w.media_type === 'series'),
    'watch_type',
    WATCH_TYPES,
  ).sort((a, b) => b.count - a.count)

  return (
    <div className="card types-card">
      <h2 className="card-label">Watching style</h2>
      {list.length === 0 ? (
        <p className="note">No series logged yet.</p>
      ) : (
        <>
          <p className="takeaway">Your usual style is {list[0].id}</p>
          <Bars list={list} top={list[0].id} />
        </>
      )}
    </div>
  )
}

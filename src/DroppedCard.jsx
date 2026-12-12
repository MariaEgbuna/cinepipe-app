import { useState } from 'react'
import Poster from './Poster'

const SHOWN = 8 // the latest drops, until "Show all" is tapped

// "Series · S1, stopped at ep 4 of 12"
function facts(item) {
  if (item.type === 'movie') return 'Movie'
  return `Series · S${item.season}, stopped at ep ${item.watched} of ${item.total ?? '?'}`
}

function List({ label, items, year }) {
  if (items.length === 0) return null
  return (
    <>
      <h3 className="card-label">{label}</h3>
      <ul className="dropped-list">
        {items.map((item) => (
          <li key={item.key}>
            <Poster path={item.poster} title={item.name} />
            <div>
              <p className="dropped-name">
                {item.name}
                {item.back && (
                  <span className="dropped-back">
                    {item.back === year ? 'came back' : `came back in ${item.back}`}
                  </span>
                )}
              </p>
              <p className="dropped-facts">{facts(item)}</p>
              {item.note && <p className="dropped-note">{item.note}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

// What I gave up on in one year. Nothing shows for a year without a drop.
export default function DroppedCard({ year, data }) {
  const { dropped, rewatches, rate, episodes } = data
  // remembered by year, so another year starts short again
  const [openYear, setOpenYear] = useState(null)
  const all = openYear === year
  if (dropped.length === 0 && rewatches.length === 0) return null

  return (
    <div className="card dropped-card">
      <h2>Didn't make the cut</h2>
      {dropped.length > 0 && (
        <dl className="dropped-numbers">
          <div>
            <dt>{dropped.length === 1 ? 'title dropped' : 'titles dropped'}</dt>
            <dd>{dropped.length}</dd>
          </div>
          <div>
            <dt>of titles tried</dt>
            <dd>{rate}%</dd>
          </div>
          <div>
            <dt>{episodes === 1 ? 'episode watched' : 'episodes watched'}</dt>
            <dd>{episodes}</dd>
          </div>
        </dl>
      )}
      <List label="Dropped" items={all ? dropped : dropped.slice(0, SHOWN)} year={year} />
      {dropped.length > SHOWN && (
        <button
          type="button"
          className="dropped-more"
          aria-expanded={all}
          onClick={() => setOpenYear(all ? null : year)}
        >
          {all ? 'Show fewer' : `Show all ${dropped.length}`}
        </button>
      )}
      <List label="Rewatches you stopped · not counted" items={rewatches} year={year} />
    </div>
  )
}

import { useOwner } from './owner'
import { useState } from 'react'
import Icon from './Icon'
import { shareDropped } from './shareDropped'
import { useShare } from './useShare'

const SHOWN = 4 // the latest drops, until "Show all" is tapped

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
          <li key={item.key} className={item.type === 'movie' ? 'is-movie' : undefined}>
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

// Turns the year's drops into a picture to share
function DroppedShare({ year, data }) {
  const isOwner = useOwner()
  const { sharing, note, share } = useShare()

  return (
    <>
      {isOwner && (
        <button type="button" className="review-share" disabled={sharing} onClick={() => share(() => shareDropped(year, data))}>
          <Icon name="share" size={16} />
          Share image
        </button>
      )}
      {note && (
        <p className="dropped-status" role="status">
          {note}
        </p>
      )}
    </>
  )
}

// What I gave up on in one year. Nothing shows for a year without a drop.
export default function DroppedCard({ year, data }) {
  const { dropped, rewatches, rate } = data
  // remembered by year, so another year starts short again
  const [openYear, setOpenYear] = useState(null)
  const all = openYear === year
  if (dropped.length === 0 && rewatches.length === 0) return null

  const extra = `${rewatches.length} ${rewatches.length === 1 ? 'rewatch' : 'rewatches'}`
  // the first number matches "dropped" above, rewatches are named apart
  let more = `Show all ${dropped.length}`
  if (rewatches.length > 0) more = dropped.length > SHOWN ? `${more} + ${extra}` : `Show ${extra}`

  return (
    <div className="card dropped-card">
      <div className="dropped-head">
        <h2>Couldn't Finish</h2>
        {/* a new year starts without the last one's message */}
        {dropped.length > 0 && <DroppedShare key={year} year={year} data={data} />}
      </div>
      {dropped.length > 0 && (
        <dl className="dropped-numbers">
          <div>
            <dt>dropped</dt>
            <dd>{dropped.length}</dd>
          </div>
          <div>
            <dt>drop rate</dt>
            <dd>{rate}%</dd>
          </div>
        </dl>
      )}
      <List label="Dropped" items={all ? dropped : dropped.slice(0, SHOWN)} year={year} />
      {(dropped.length > SHOWN || rewatches.length > 0) && (
        <button
          type="button"
          className="dropped-more"
          aria-expanded={all}
          onClick={() => setOpenYear(all ? null : year)}
        >
          {all ? 'Show fewer' : more}
        </button>
      )}
      {all && (
        <List label="Rewatches you stopped · not counted" items={rewatches} year={year} />
      )}
    </div>
  )
}

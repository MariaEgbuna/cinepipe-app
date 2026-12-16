import { useOwner } from '../owner'
import { useState } from 'react'
import Icon from '../Icon'
import RankedList from '../RankedList'
import Toggle from '../Toggle'
import { topRated, ratedYears, inYear, seasonList, ratingColour } from '../topRated'
import { shareFailure } from '../shareImage'
import { SHARE_ROWS, shareTop } from '../shareTop'
import { formatRating } from '../format'

// the newest review written for each title, among the watches being counted
function latestReviews(watches) {
  const reviews = new Map()
  const newest = [...watches].sort(
    (a, b) => watchDate(b).localeCompare(watchDate(a)) || b.log_id - a.log_id,
  )
  for (const w of newest) {
    const key = `${w.media_type}:${w.code}`
    if (w.review && !reviews.has(key)) reviews.set(key, w.review)
  }
  return reviews
}

const KINDS = [
  { type: 'movie', kind: 'movies', label: 'Movies' },
  { type: 'series', kind: 'series', label: 'Series' },
]

// Movies and series side by side on wide screens. Narrower screens show one
// at a time, picked with the switch.
export default function TopRated({ watches, titles, onOpen }) {
  const isOwner = useOwner()
  const [type, setType] = useState('movie')
  // an empty year means all time
  const [year, setYear] = useState('')
  const [rewatches, setRewatches] = useState(false)
  const [worst, setWorst] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const counted = rewatches ? watches : watches.filter((w) => !w.is_rewatch)
  const inPicked = inYear(counted, year)
  const side = worst ? 'Bottom' : 'Top'
  const choices = ['', ...ratedYears(watches)]
  const label = (y) => y || 'All time'

  async function share({ type, kind }, top) {
    setSharing(true)
    setShareNote('')
    const reviews = latestReviews(inPicked)
    const rows = top.slice(0, SHARE_ROWS[type]).map(({ watch, rating, seasons }) => {
      const key = `${watch.media_type}:${watch.code}`
      const t = titles.get(key)
      return {
        name: t?.title ?? watch.code,
        seasons: seasonList(seasons),
        poster: t?.poster_path,
        rating: formatRating(rating),
        colour: ratingColour(rating),
        review: reviews.get(key),
      }
    })
    try {
      const result = await shareTop({
        type,
        worst,
        kicker: `${side} ${rows.length} ${kind} \u00b7 ${label(year)}`,
        rows,
        fileName: `cinepipe-${side.toLowerCase()}-${kind}-${year || 'all-time'}.png`,
      })
      if (result === 'saved') setShareNote('Picture saved to your downloads.')
    } catch (error) {
      setShareNote(shareFailure(error))
    }
    setSharing(false)
  }

  return (
    <div className="rankings">
      <div className="top-row">
        <Toggle
          view={type}
          onChange={setType}
          options={KINDS.map((k) => ({ id: k.type, label: k.label }))}
        />
        <div className="top-actions">
          <button
            type="button"
            className="rw-choice"
            aria-label={`Filters, showing ${worst ? 'worst' : 'best'}, ${label(year)}`}
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            {worst ? 'Worst \u00B7 ' : ''}
            {label(year)} {'\u25BE'}
          </button>
        </div>
      </div>

      {choosing && (
        <>
          <div className="rw-shade" onClick={() => setChoosing(false)} />
          <div
            className="rw-sheet"
            onKeyDown={(e) => e.key === 'Escape' && setChoosing(false)}
          >
            <p className="sheet-label">Show</p>
            <div className="rw-filters" role="group" aria-label="Best or worst">
              {[false, true].map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  className={worst === on ? 'rw-pill active' : 'rw-pill'}
                  aria-pressed={worst === on}
                  onClick={() => setWorst(on)}
                >
                  {on ? 'Worst' : 'Best'}
                </button>
              ))}
            </div>
            <p className="sheet-label">Year</p>
            <div className="rw-filters" role="group" aria-label="Which year">
              {choices.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={year === y ? 'rw-pill active' : 'rw-pill'}
                  aria-pressed={year === y}
                  onClick={() => setYear(y)}
                >
                  {label(y)}
                </button>
              ))}
            </div>
            <p className="sheet-label">Rewatches</p>
            <div className="rw-filters" role="group" aria-label="Rewatches">
              {[false, true].map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  className={rewatches === on ? 'rw-pill active' : 'rw-pill'}
                  aria-pressed={rewatches === on}
                  onClick={() => setRewatches(on)}
                >
                  {on ? 'Included' : 'Hidden'}
                </button>
              ))}
            </div>
            <button type="button" className="rw-done" onClick={() => setChoosing(false)}>
              Done
            </button>
          </div>
        </>
      )}

      {shareNote && (
        <p className="note" role="status">
          {shareNote}
        </p>
      )}

      <div className="rank-columns">
        {KINDS.map((k) => {
          const top = topRated(inPicked, k.type, worst)
          return (
            <section
              key={k.type}
              className={`card rank-card rank-${k.type}${k.type === type ? ' picked' : ''}`}
            >
              <div className="rank-head">
                <h2 className="card-label">
                  <i aria-hidden="true" />
                  {side} 10 {k.kind}
                </h2>
                {isOwner && (
                  <button
                    type="button"
                    className="share-button"
                    aria-label={`Share ${side.toLowerCase()} ${SHARE_ROWS[k.type]} ${k.kind}`}
                    disabled={sharing || top.length === 0}
                    onClick={() => share(k, top)}
                  >
                    <Icon name="share" size={16} />
                  </button>
                )}
              </div>
              {top.length === 0 ? (
                <p className="note">Nothing rated yet.</p>
              ) : (
                <RankedList entries={top} titles={titles} onOpen={onOpen} />
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

// A watch is dated by its finish date, or its start date if it has none
function watchDate(w) {
  return String(w.end_date || w.start_date).slice(0, 10)
}

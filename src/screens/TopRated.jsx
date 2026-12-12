import { useState } from 'react'
import RankedList from '../RankedList'
import Toggle from '../Toggle'
import { topRated, ratedYears, inYear, seasonList, ratingColour } from '../topRated'
import { MAX_ROWS, shareTop } from '../shareTop'
import { formatRating } from '../format'

export default function TopRated({ watches, titles, onOpen }) {
  const [type, setType] = useState('movie')
  // an empty year means all time
  const [year, setYear] = useState('')
  const [rewatches, setRewatches] = useState(false)
  const [worst, setWorst] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const counted = rewatches ? watches : watches.filter((w) => !w.is_rewatch)
  const top = topRated(inYear(counted, year), type, worst)
  const side = worst ? 'Bottom' : 'Top'
  const choices = ['', ...ratedYears(watches)]
  const label = (y) => y || 'All time'

  async function share() {
    setSharing(true)
    setShareNote('')
    const kind = type === 'movie' ? 'movies' : 'series'
    const rows = top.slice(0, MAX_ROWS).map(({ watch, rating, seasons }) => {
      const t = titles.get(`${watch.media_type}:${watch.code}`)
      return {
        name: t?.title ?? watch.code,
        seasons: seasonList(seasons),
        poster: t?.poster_path,
        rating: formatRating(rating),
        colour: ratingColour(rating),
      }
    })
    try {
      const result = await shareTop({
        heading: `${side} ${rows.length} ${kind} · ${label(year)}`,
        rows,
        fileName: `cinepipe-${side.toLowerCase()}-${kind}-${year || 'all-time'}.png`,
      })
      if (result === 'saved') setShareNote('Picture saved to your downloads.')
    } catch {
      setShareNote('Could not make the picture. Please try again.')
    }
    setSharing(false)
  }

  return (
    <>
      <div className="top-row">
        <Toggle
          view={type}
          onChange={setType}
          options={[
            { id: 'movie', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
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
          <button
            type="button"
            className="share-button"
            aria-label={`Share ${side.toLowerCase()} ${MAX_ROWS}`}
            disabled={sharing || top.length === 0}
            onClick={share}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" />
            </svg>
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

      {top.length === 0 ? (
        <p className="note">Nothing rated yet.</p>
      ) : (
        <RankedList entries={top} titles={titles} onOpen={onOpen} />
      )}
    </>
  )
}
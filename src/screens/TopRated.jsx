import { useState } from 'react'
import RankedList from '../RankedList'
import Toggle from '../Toggle'
import { topRated, ratedYears, inYear } from '../topRated'

export default function TopRated({ watches, titles, onOpen }) {
  const [type, setType] = useState('movie')
  // an empty year means all time
  const [year, setYear] = useState('')
  const [choosing, setChoosing] = useState(false)
  const top = topRated(inYear(watches, year), type)
  const choices = ['', ...ratedYears(watches)]
  const label = (y) => y || 'All time'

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
        <button
          type="button"
          className="rw-choice"
          aria-label={`Year, showing ${label(year)}`}
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
        >
          {label(year)} {'\u25BE'}
        </button>
      </div>

      {choosing && (
        <>
          <div className="rw-shade" onClick={() => setChoosing(false)} />
          <div
            className="rw-sheet"
            onKeyDown={(e) => e.key === 'Escape' && setChoosing(false)}
          >
            <div className="rw-filters" role="group" aria-label="Which year">
              {choices.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={year === y ? 'rw-pill active' : 'rw-pill'}
                  aria-pressed={year === y}
                  onClick={() => {
                    setYear(y)
                    setChoosing(false)
                  }}
                >
                  {label(y)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {top.length === 0 ? (
        <p className="note">Nothing rated yet.</p>
      ) : (
        <RankedList watches={top} titles={titles} onOpen={onOpen} />
      )}
    </>
  )
}

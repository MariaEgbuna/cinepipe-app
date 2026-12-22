import { useOwner } from '../owner'
import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon'
import RankedList from '../RankedList'
import Pager from '../Pager'
import { usePages } from '../usePages'
import Toggle from '../Toggle'
import { topRated, rankings, ratedYears, inYear, ratingColour } from '../topRated'
import { shareFailure } from '../shareImage'
import { SHARE_ROWS, shareTop } from '../shareTop'
import { formatRating } from '../format'

const KINDS = [
  { type: 'movie', kind: 'movies', label: 'Movies' },
  { type: 'series', kind: 'series', label: 'Series' },
]

const PAGE_SIZE = 10

// One list with its pages. resetKey sends it back to page 1 when it changes.
// Page 1 is the top 10. An unseen copy of it sits under the list, so every
// page is as tall and the buttons stay put. Later pages take as many titles
// as fill that height: more than 10 beside the big posters of a wide screen.
function RankPages({ entries, resetKey, titles, onOpen }) {
  const space = useRef(null)
  const [later, setLater] = useState(PAGE_SIZE)
  const pages = usePages(entries, resetKey, PAGE_SIZE, later)

  useEffect(() => {
    // measured again when the window changes size, or a hidden list is shown
    const observer = new ResizeObserver(() => {
      const box = space.current
      // the rows under the top three are the size of a later page's rows
      const rows = [...box.querySelectorAll('li:nth-child(n + 4) button')]
      if (!box.offsetHeight || rows.length === 0) return
      const row = Math.min(...rows.map((r) => r.offsetHeight))
      setLater(Math.max(PAGE_SIZE, Math.floor(box.offsetHeight / row)))
    })
    observer.observe(space.current)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div className="rank-hold">
        <div className="rank-space" ref={space} aria-hidden="true" inert>
          <RankedList entries={entries.slice(0, PAGE_SIZE)} titles={titles} onOpen={onOpen} />
        </div>
        <RankedList
          entries={pages.pageItems}
          start={pages.start + 1}
          titles={titles}
          onOpen={onOpen}
        />
      </div>
      <Pager {...pages} stay />
    </>
  )
}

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
    const rows = top.slice(0, SHARE_ROWS[type]).map(({ watch, rating }) => {
      const t = titles.get(`${watch.media_type}:${watch.code}`)
      return {
        poster: t?.poster_path,
        rating: formatRating(rating),
        colour: ratingColour(rating),
      }
    })
    try {
      const result = await shareTop({
        type,
        worst,
        kicker: `${side} ${rows.length} ${kind} \u00b7 ${label(year)}`,
        rows,
        fileName: `cinepipe-${side.toLowerCase()}-${kind}-${year || 'all-time'}`,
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
          <div className="rw-shade" data-back onClick={() => setChoosing(false)} />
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
            {isOwner && (
              <>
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
              </>
            )}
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
          const top = topRated(inPicked, k.type, worst) // for the picture
          const ranked = rankings(inPicked, k.type, worst)
          return (
            <section
              key={k.type}
              className={`card rank-card rank-${k.type}${k.type === type ? ' picked' : ''}`}
            >
              <div className="rank-head">
                <h2 className="card-label">
                  <i aria-hidden="true" />
                  {side} {k.kind}
                  {ranked.length > 0 && ` \u00b7 ${ranked.length}`}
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
              {ranked.length === 0 ? (
                <p className="note">
                  {top.length === 0
                    ? 'Nothing rated yet.'
                    : worst
                      ? 'Nothing rated under 7.0.'
                      : 'Nothing rated 7.0 or higher yet.'}
                </p>
              ) : (
                <RankPages
                  entries={ranked}
                  resetKey={`${year}|${worst}|${rewatches}`}
                  titles={titles}
                  onOpen={onOpen}
                />
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

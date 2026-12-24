import { useOwner } from '../owner'
import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon'
import RankedList from '../RankedList'
import Pager from '../Pager'
import { usePages } from '../usePages'
import Toggle from '../Toggle'
import { topRated, rankings, ratedYears, inYear, ratingColour, seasonRanges } from '../topRated'
import { useShare } from '../useShare'
import { ChoiceButton, ChoiceSheet } from '../ChoiceSheet'
import { shareTop } from '../shareTop'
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
  const { sharing, note: shareNote, share } = useShare()
  const counted = rewatches ? watches : watches.filter((w) => !w.is_rewatch)
  const inPicked = inYear(counted, year)
  const side = worst ? 'Bottom' : 'Top'
  const choices = ['', ...ratedYears(watches)]
  const label = (y) => y || 'All time'

  // what the card of choices offers. Visitors have no rewatches to include.
  const groups = [
    {
      label: 'Show',
      name: 'Best or worst',
      value: worst,
      onChange: setWorst,
      options: [
        { id: false, label: 'Best' },
        { id: true, label: 'Worst' },
      ],
    },
    {
      label: 'Year',
      name: 'Which year',
      value: year,
      onChange: setYear,
      options: choices.map((y) => ({ id: y, label: label(y) })),
    },
    isOwner && {
      label: 'Rewatches',
      name: 'Rewatches',
      value: rewatches,
      onChange: setRewatches,
      options: [
        { id: false, label: 'Hidden' },
        { id: true, label: 'Included' },
      ],
    },
  ].filter(Boolean)

  function makeRanking({ kind }, top) {
    const rows = top.map(({ watch, rating, seasons }) => {
      const t = titles.get(`${watch.media_type}:${watch.code}`)
      return {
        poster: t?.poster_path,
        rating: formatRating(rating),
        colour: ratingColour(rating),
        seasons: seasonRanges(seasons), // empty for a movie
      }
    })
    return shareTop({
      worst,
      kicker: `${side} ${rows.length} ${kind} \u00b7 ${label(year)}`,
      rows,
      fileName: `cinepipe-${side.toLowerCase()}-${kind}-${year || 'all-time'}`,
    })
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
          <ChoiceButton
            showing={`${worst ? 'worst' : 'best'}, ${label(year)}`}
            open={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            {worst ? 'Worst \u00B7 ' : ''}
            {label(year)}
          </ChoiceButton>
        </div>
      </div>

      {choosing && (
        <ChoiceSheet groups={groups} onClose={() => setChoosing(false)} />
      )}

      {shareNote && (
        <p className="note" role="status">
          {shareNote}
        </p>
      )}

      <div className="rank-columns">
        {KINDS.map((k) => {
          const ranked = rankings(inPicked, k.type, worst)
          // for the picture: the top 10, or the worst 10 of the bottom list
          const top = worst ? ranked.slice(0, 10) : topRated(inPicked, k.type)
          const unrated = topRated(inPicked, k.type).length === 0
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
                    aria-label={`Share ${side.toLowerCase()} ${top.length} ${k.kind}`}
                    disabled={sharing || top.length === 0}
                    onClick={() => share(() => makeRanking(k, top))}
                  >
                    <Icon name="share" size={16} />
                  </button>
                )}
              </div>
              {ranked.length === 0 ? (
                <p className="note">
                  {unrated
                    ? 'Nothing rated yet.'
                    : worst
                      ? 'Nothing rated 5.6 or lower.'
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

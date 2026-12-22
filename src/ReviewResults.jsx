import { formatDate, formatRating } from './format'
import { ratingThemeColour } from './topRated'
import { watchDate } from './watchDate'
import { findInText } from './searchMatch'

const SEARCH_FROM = 2 // letters before anything is shown
const BEFORE = 50 // how much of the review to show either side of the words
const AFTER = 90

// The part of the review around the words, cut at spaces, with them marked
function Snippet({ text, range: [start, end] }) {
  let first = Math.max(0, start - BEFORE)
  if (first > 0) first = text.indexOf(' ', first) + 1 || first
  if (first > start) first = start
  let last = Math.min(text.length, end + AFTER)
  if (last < text.length) last = Math.max(end, text.lastIndexOf(' ', last))
  return (
    <span className="review-hit-text">
      {first > 0 && '…'}
      {text.slice(first, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end, last)}
      {last < text.length && '…'}
    </span>
  )
}

// Every review and drop note with the words in it. watches are newest first.
export default function ReviewResults({ query, watches, titles, onOpen }) {
  const words = query.trim()
  if (words.length < SEARCH_FROM) {
    return <p className="note">Type a word or phrase from a review or drop note.</p>
  }

  const found = watches.flatMap((watch) => {
    const range = watch.review ? findInText(watch.review, words) : null
    return range ? [{ watch, range }] : []
  })

  return (
    <div className="review-results">
      <p className="note" role="status">
        {found.length === 0
          ? `No review mentions "${words}".`
          : `${found.length} ${found.length === 1 ? 'review' : 'reviews'}, all months`}
      </p>
      <ul>
        {found.map(({ watch, range }) => {
          const name = titles.get(`${watch.media_type}:${watch.code}`)?.title ?? watch.code
          const season =
            watch.season_no === null ? '' : ` · S${String(watch.season_no).padStart(2, '0')}`
          return (
            <li key={`${watch.media_type}-${watch.log_id}`}>
              <button
                type="button"
                className="review-hit"
                aria-haspopup="dialog"
                onClick={() => onOpen({ type: watch.media_type, code: watch.code })}
              >
                <span className="review-hit-top">
                  <span className="review-hit-title">
                    {name}
                    {season}
                  </span>
                  {watch.rating !== null && (
                    <span style={{ color: ratingThemeColour(watch.rating) }}>
                      {formatRating(watch.rating)}
                    </span>
                  )}
                </span>
                <span className="review-hit-date">
                  {[formatDate(watchDate(watch)), watch.watch_status === 'Dropped' && 'Dropped']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <Snippet text={watch.review} range={range} />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

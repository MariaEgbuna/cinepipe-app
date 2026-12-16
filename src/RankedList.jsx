import Poster from './Poster'
import { formatRating } from './format'
import { seasonList, ratingThemeColour } from './topRated'

// A numbered list. A series shows the seasons behind its rating. start is the
// number of the first entry; the first page shows its top three as posters.
export default function RankedList({ entries, titles, onOpen, start = 1 }) {
  return (
    <ol className={start === 1 ? 'rank-list podium' : 'rank-list'} start={start}>
      {entries.map(({ watch, rating, seasons }, i) => {
        const { media_type: type, code } = watch
        const t = titles.get(`${type}:${code}`)
        const name = t?.title ?? code
        return (
          <li key={`${type}-${code}`}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onOpen({ type, code })}
            >
              <span className="rank-no">{start + i}</span>
              <Poster path={t?.poster_path} title={name} />
              <span className="rank-name">
                <span className="rank-title">{name}</span>
                {/* kept when empty, so the top three line up */}
                <span className="rank-seasons">{seasonList(seasons)}</span>
              </span>
              <span className="rank-rating" style={{ color: ratingThemeColour(rating) }}>{formatRating(rating)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

import Poster from './Poster'
import { formatRating } from './format'
import { seasonList, ratingThemeColour } from './topRated'

// A numbered list. A series shows the seasons behind its rating.
export default function RankedList({ entries, titles, onOpen }) {
  return (
    <ol className="rank-list">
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
              <span className="rank-no">{i + 1}</span>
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

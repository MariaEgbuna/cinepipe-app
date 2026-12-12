import Poster from './Poster'
import { formatRating } from './format'
import { seasonList } from './topRated'
import { opensAsDialog } from './detailsLayout'

// The top three as big posters side by side, each with its rank on the
// corner, its name and its score underneath.
export default function Podium({ entries, titles, onOpen }) {
  // only a pop-up window is announced as one
  const dialog = opensAsDialog(false)
  return (
    <ol className="podium">
      {entries.map(({ watch, rating, seasons }, i) => {
        const { media_type: type, code } = watch
        const t = titles.get(`${type}:${code}`)
        const name = t?.title ?? code
        return (
          <li key={`${type}-${code}`}>
            <button
              type="button"
              aria-haspopup={dialog ? 'dialog' : undefined}
              onClick={() => onOpen({ type, code })}
            >
              <span className="podium-poster">
                <Poster path={t?.poster_path} title={name} />
                <span className="podium-no">{i + 1}</span>
              </span>
              <span className="podium-name">{name}</span>
              <span className="rank-rating">{formatRating(rating)}</span>
              {seasons.length > 0 && (
                <span className="rank-seasons">{seasonList(seasons)}</span>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

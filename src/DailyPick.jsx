import Poster from './Poster'
import { formatRuntime } from './format'

// Today's recommendation: the poster, with the synopsis beside it
export default function DailyPick({ item, onClick }) {
  const seasons = item.total_seasons
  const length =
    item.type === 'movie'
      ? formatRuntime(item.runtime_mins)
      : seasons && `${seasons} ${Number(seasons) === 1 ? 'season' : 'seasons'}`
  return (
    <button type="button" className="daily-pick" aria-haspopup="dialog" onClick={onClick}>
      <Poster path={item.poster_path} title={item.title} />
      <span className="daily-info">
        <span className="daily-type">
          {item.type === 'series' ? 'Series' : 'Movie'}
        </span>
        <span className="daily-title">{item.title}</span>
        <span className="tile-sub">
          {[item.year_released, length].filter(Boolean).join(' \u00b7 ')}
        </span>
        {item.genres?.length > 0 && (
          <span className="tile-sub">{item.genres.slice(0, 2).join(', ')}</span>
        )}
        {item.synopsis && <span className="daily-synopsis">{item.synopsis}</span>}
      </span>
    </button>
  )
}
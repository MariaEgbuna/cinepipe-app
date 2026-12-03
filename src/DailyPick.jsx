import Poster from './Poster'

// Today's recommendation: the poster, with the synopsis beside it
export default function DailyPick({ item, onClick }) {
  return (
    <button type="button" className="daily-pick" aria-haspopup="dialog" onClick={onClick}>
      <Poster path={item.poster_path} title={item.title} />
      <span className="daily-info">
        <span className="daily-title">{item.title}</span>
        <span className="tile-sub">
          {[item.year_released, item.type === 'series' ? 'Series' : null]
            .filter(Boolean)
            .join(' \u00b7 ')}
        </span>
        {item.synopsis && <span className="daily-synopsis">{item.synopsis}</span>}
      </span>
    </button>
  )
}
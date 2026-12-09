import Poster from './Poster'

// The poster grid of the Library and Watchlist. sub gives the line under a title.
export default function PosterGrid({ items, codeKey, sub, onSelect }) {
  return (
    <ul className="grid">
      {items.map((item) => (
        <li key={item[codeKey]}>
          <button
            type="button"
            className="tile"
            aria-haspopup="dialog"
            onClick={() => onSelect(item[codeKey])}
          >
            <Poster path={item.poster_path} title={item.title} />
            <span className="tile-title">{item.title}</span>
            <span className="tile-sub">{sub(item)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

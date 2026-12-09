import Poster from './Poster'

// The poster grid of the Library and Watchlist. sub gives the line under
// a title, and unseen marks a title with a dashed edge.
export default function PosterGrid({ items, codeKey, sub, unseen, onSelect }) {
  return (
    <ul className="grid">
      {items.map((item) => (
        <li key={item[codeKey]}>
          <button
            type="button"
            className={unseen?.(item) ? 'tile tile-unseen' : 'tile'}
            aria-haspopup="dialog"
            onClick={() => onSelect(item[codeKey])}
          >
            <Poster path={item.poster_path} title={item.title} />
            <span className="tile-title">{item.title}</span>
            <span className="tile-sub">{sub(item)}</span>
            {/* the dashed edge, in words for screen readers */}
            {unseen?.(item) && <span className="sr-only">Not watched yet</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

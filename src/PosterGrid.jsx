import Poster from './Poster'
import { opensAsDialog } from './detailsLayout'

// The poster grid of the Library and Watchlist. sub gives the line under a
// title. tone, if given, puts a status dot in the corner (see statusTone).
// selected outlines the title whose details are open beside the grid.
// panel says the details can open beside the grid (the Library).
export default function PosterGrid({ items, codeKey, sub, tone, selected, onSelect, panel = false }) {
  // Only a pop-up window is announced as one. A phone page or the side
  // panel is not a pop-up, so screen readers should not call it that.
  const dialog = opensAsDialog(panel)
  return (
    <ul className="grid">
      {items.map((item) => (
        <li key={item[codeKey]}>
          <button
            type="button"
            className={item[codeKey] === selected ? 'tile selected' : 'tile'}
            aria-haspopup={dialog ? 'dialog' : undefined}
            aria-current={item[codeKey] === selected ? 'true' : undefined}
            onClick={() => onSelect(item[codeKey])}
          >
            <span className="tile-cover">
              <Poster path={item.poster_path} title={item.title} />
              {tone && <span className={`status-dot tone-${tone(item)}`} />}
            </span>
            <span className="tile-title">{item.title}</span>
            <span className="tile-sub">{sub(item)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

// The key to the dots, under the grid
export function DotKey() {
  return (
    <p className="dot-key" aria-hidden="true">
      <span>
        <i className="status-dot tone-done" /> Finished
      </span>
      <span>
        <i className="status-dot tone-watching" /> Watching
      </span>
      <span>
        <i className="status-dot tone-unseen" /> Not seen
      </span>
    </p>
  )
}
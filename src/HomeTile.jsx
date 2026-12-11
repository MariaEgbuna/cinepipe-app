import Poster from './Poster'

// A poster with its title over the bottom, and a line underneath, for Home
export default function HomeTile({ title, poster, sub, onClick }) {
  return (
    <li>
      <button
        type="button"
        className="tile"
        aria-haspopup="dialog"
        onClick={onClick}
      >
        <span className="tile-cover">
          <Poster path={poster} title={title} />
          <span className="tile-over">{title}</span>
        </span>
        <span className="tile-sub">{sub}</span>
      </button>
    </li>
  )
}

import Poster from './Poster'

// A poster with its title and a line or two underneath, for the Home rows
export default function HomeTile({ title, poster, sub, onClick }) {
  return (
    <li>
      <button
        type="button"
        className="tile"
        aria-haspopup="dialog"
        onClick={onClick}
      >
        <Poster path={poster} title={title} />
        <span className="home-title">{title}</span>
        <span className="tile-sub">{sub}</span>
      </button>
    </li>
  )
}

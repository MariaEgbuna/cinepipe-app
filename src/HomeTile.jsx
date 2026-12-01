import RatedPoster from './RatedPoster'

// A poster with its title and a line or two underneath, for the Home rows
export default function HomeTile({ title, poster, sub, rating, reason, onClick }) {
  return (
    <li>
      <button
        type="button"
        className="tile"
        aria-haspopup="dialog"
        onClick={onClick}
      >
        <RatedPoster path={poster} title={title} rating={rating} />
        <span className="home-title">{title}</span>
        <span className="tile-sub">{sub}</span>
        {reason && <span className="tile-reason">{reason}</span>}
      </button>
    </li>
  )
}

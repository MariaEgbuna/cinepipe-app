import { formatRating } from './format'
import Poster from './Poster'

// A poster for the grids, with your rating in a circle in the corner.
// Anything else (like a rank number) can be passed in as children.
export default function RatedPoster({ path, title, rating, children }) {
  return (
    <span className="rated-poster">
      <Poster path={path} title={title} />
      {rating !== undefined && rating !== null && (
        <span className="rating-badge">
          <span className="sr-only">Rated </span>
          {formatRating(rating)}
        </span>
      )}
      {children}
    </span>
  )
}

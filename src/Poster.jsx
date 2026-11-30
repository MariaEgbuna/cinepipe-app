import { useState } from 'react'

const TMDB_IMAGES = 'https://image.tmdb.org/t/p/w342'

// A TMDB poster, or the title on a plain block if there is no picture.
// Pictures only load as you scroll near them.
export default function Poster({ path, title, className = '' }) {
  const [failedPath, setFailedPath] = useState(null)
  const showImage = path && failedPath !== path

  return (
    <span className={`poster ${className}`}>
      {showImage ? (
        <img
          src={`${TMDB_IMAGES}${path}`}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedPath(path)}
        />
      ) : (
        <span className="poster-fallback" aria-hidden="true">{title}</span>
      )}
    </span>
  )
}

// A poster you can click to open its details
export function PosterButton({ path, title, className = '', onClick }) {
  return (
    <button
      type="button"
      className={`poster-button ${className}`}
      aria-label={`Details for ${title}`}
      onClick={onClick}
    >
      <Poster path={path} title={title} />
    </button>
  )
}

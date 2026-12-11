import { useState } from 'react'

const TMDB_IMAGES = 'https://image.tmdb.org/t/p/w342'

// A dark colour picked from the title, so a title without a picture still
// gets its own block, and the same one every time
function tint(title = '') {
  let hash = 0
  for (const char of String(title)) hash = (hash * 31 + char.codePointAt(0)) % 360
  return `hsl(${hash} 28% 22%)`
}

// A TMDB poster, or the title on a coloured block if there is no picture.
// Pictures only load as you scroll near them.
export default function Poster({ path, title, className = '' }) {
  const [failedPath, setFailedPath] = useState(null)
  const showImage = path && failedPath !== path

  return (
    <span className={`poster ${className}`} style={{ backgroundColor: tint(title) }}>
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

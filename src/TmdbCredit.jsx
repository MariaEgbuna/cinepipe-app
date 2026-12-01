import { useState } from 'react'

// TMDB asks for this exact wording, with one of their approved logos.
// Download a logo from TMDB and save it as public/tmdb-logo.svg.
// Until then, only the wording shows.
export default function TmdbCredit() {
  const [noLogo, setNoLogo] = useState(false)

  return (
    <p className="tmdb">
      {!noLogo && (
        <img
          className="tmdb-logo"
          src="/tmdb-logo.svg"
          alt="TMDB"
          onError={() => setNoLogo(true)}
        />
      )}
      <span>
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </span>
    </p>
  )
}

import { useState } from 'react'
import HomeTile from '../HomeTile'
import { nextSeason } from '../recommend'

// How many show before "Show all": phones fit fewer (see App.css)
const WIDE = 6
const PHONE = 3

export default function ContinueWatching({ series, onOpen }) {
  const [all, setAll] = useState(false)
  if (series.length === 0) return null

  return (
    <section className="home-section">
      <div className="home-head">
        <div>
          <h2>Continue Watching</h2>
          <p className="home-note">Shows waiting for you</p>
        </div>
        {series.length > PHONE && (
          <button
            type="button"
            className={
              series.length > WIDE ? 'home-link' : 'home-link home-link-narrow'
            }
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? 'Show less' : `Show all ${series.length}`}
          </button>
        )}
      </div>
      <ul className={all ? 'home-row' : 'home-row short-row'}>
        {(all ? series : series.slice(0, WIDE)).map((s) => (
          <HomeTile
            key={s.series_code}
            title={s.title}
            poster={s.poster_path}
            sub={nextSeason(s.progress)}
            onClick={() => onOpen({ type: 'series', code: s.series_code })}
          />
        ))}
      </ul>
    </section>
  )
}

import { useState } from 'react'
import { formatRating } from '../format'
import Poster from '../Poster'
import Toggle from '../Toggle'
import { topRated } from '../topRated'

export default function TopRated({ watches, titles, onOpen }) {
  const [type, setType] = useState('movie')
  const top = topRated(watches, type)

  return (
    <>
      <h2 className="section-title">Top rated</h2>
      <Toggle
        view={type}
        onChange={setType}
        options={[
          { id: 'movie', label: 'Movies' },
          { id: 'series', label: 'Seasons' },
        ]}
      />
      <p className="note">
        Up to 24, using your latest rating for each. Equal ratings are ordered
        newest first.
      </p>
      {top.length === 0 && <p className="note">Nothing rated yet.</p>}
      <ol className="grid ranked">
        {top.map((w, i) => {
          const t = titles.get(`${w.media_type}:${w.code}`)
          const name = t?.title ?? w.code
          return (
            <li key={`${w.media_type}-${w.log_id}`}>
              <button
                type="button"
                className="tile"
                aria-haspopup="dialog"
                onClick={() => onOpen({ type: w.media_type, code: w.code })}
              >
                <span className="ranked-poster">
                  <Poster path={t?.poster_path} title={name} />
                  <span className="rank">{i + 1}</span>
                </span>
                <span className="tile-title">{name}</span>
                <span className="tile-sub">
                  <strong className="ranked-rating">{formatRating(w.rating)}</strong>
                  {w.season_no !== null && ` · Season ${w.season_no}`}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}

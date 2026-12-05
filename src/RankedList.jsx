import Poster from './Poster'
import { formatRating } from './format'

// A numbered list. Seasons read "Veep · S5".
export default function RankedList({ watches, titles, onOpen }) {
  const items = watches.map((w, i) => {
    const t = titles.get(`${w.media_type}:${w.code}`)
    const name = t?.title ?? w.code
    return {
      key: `${w.media_type}-${w.log_id}`,
      rank: i + 1,
      poster: t?.poster_path,
      name,
      label: w.season_no === null ? name : `${name} · S${w.season_no}`,
      rating: formatRating(w.rating),
      open: () => onOpen({ type: w.media_type, code: w.code }),
    }
  })

  return (
    <ol className="rank-list">
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" aria-haspopup="dialog" onClick={item.open}>
            <span className="rank-no">{item.rank}</span>
            <Poster path={item.poster} title={item.name} />
            <span className="rank-name">{item.label}</span>
            <span className="rank-rating">{item.rating}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

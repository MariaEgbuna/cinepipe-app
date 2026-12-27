import Poster from './Poster'
import { statusLabel, statusTone } from './format'
import { titleKey } from './listsData'

// A list as numbered posters, three across on a phone
export default function ListGrid({ titles, numberOf, onSelect }) {
  return (
    <ol className="list-grid">
      {titles.map((t, i) => {
        const key = titleKey(t.type, t.code)
        const isMovie = t.type === 'movie'
        return (
          <li key={key}>
            <button type="button" onClick={() => onSelect(key)}>
              <span className="list-grid-poster">
                <Poster path={t.poster_path} title={t.title} />
                <b>{numberOf(t, i)}</b>
                <i className={`status-dot tone-${statusTone(t.watch_status, isMovie)}`} />
              </span>
              <span className="list-grid-title">{t.title}</span>
              <span className="sr-only">{statusLabel(t.watch_status, isMovie)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

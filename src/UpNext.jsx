import Icon from './Icon'
import Poster from './Poster'
import { nextSeason } from './recommend'

export default function UpNext({ title, dropped, going, onOpen }) {
  const season = going && title.type === 'series' ? nextSeason(title.progress) : ''
  return (
    <button
      type="button"
      className={dropped ? 'up-next is-dropped' : 'up-next'}
      onClick={onOpen}
    >
      <span className="up-next-poster">
        <Poster path={title.poster_path} title={title.title} />
      </span>
      <span className="up-next-text">
        <em>
          {dropped
            ? 'Only dropped ones left. Give it another go?'
            : going
              ? 'Continue'
              : 'Up next'}
        </em>
        <strong>{title.title}</strong>
        {season && <span>{season}</span>}
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  )
}

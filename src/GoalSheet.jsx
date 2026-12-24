import { useState } from 'react'
import { Sheet, Actions } from './LogParts'
import { callDatabase } from './database'
import { parseCount } from './logWatch'
import { useSheet } from './useSheet'

// One target: the number, with a button either side
function Target({ label, text, onText }) {
  const n = parseCount(text, 1, 999)
  const step = (by) => onText(String(Math.min(999, Math.max(1, (n ?? 1) + by))))
  return (
    <div className="log-block">
      <span className="log-label">{label}</span>
      <div className="log-rating">
        <button type="button" aria-label={`Lower the ${label} target`} onClick={() => step(-1)}>
          &minus;
        </button>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${label} target`}
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
        <button type="button" aria-label={`Raise the ${label} target`} onClick={() => step(1)}>
          +
        </button>
      </div>
      {n === undefined && <p className="log-error">Use a whole number from 1 to 999.</p>}
    </div>
  )
}

export default function GoalSheet({ progress, onClose }) {
  const { dialog, close, busy, error, setError, run } = useSheet()
  const [movies, setMovies] = useState(String(progress.movies.total))
  const [seasons, setSeasons] = useState(String(progress.seasons.total))

  // changing a number clears the last message
  const typed = (set) => (text) => {
    setError(null)
    set(text)
  }

  function save() {
    const m = parseCount(movies, 1, 999)
    const s = parseCount(seasons, 1, 999)
    if (m === undefined || s === undefined) {
      setError('Check the two numbers.')
      return
    }
    run(
      () =>
        callDatabase(
          'set_goal',
          { p_year: progress.year, p_movies: m, p_seasons: s },
          'goal-changed',
        ),
      'Goal saved.',
    )
  }

  return (
    <Sheet
      dialog={dialog}
      title={`Edit ${progress.year} goal`}
      sub={null}
      error={error}
      onClose={onClose}
    >
      <Target label="Movies" text={movies} onText={typed(setMovies)} />
      <Target label="Seasons" text={seasons} onText={typed(setSeasons)} />
      <Actions label="Save" busy={busy} onConfirm={save} onCancel={close} />
    </Sheet>
  )
}

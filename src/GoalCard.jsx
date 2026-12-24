import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { goalProgress } from './goal'
import { todayLagos } from './logWatch'
import GoalSheet from './GoalSheet'
import Icon from './Icon'

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`

function Bar({ label, kind, part, started, passed }) {
  const status =
    part.count >= part.total ? 'Done' : part.behind > 0 ? `${part.behind} behind` : 'On track'
  return (
    <div className={`goal-${kind}`}>
      <p className="goal-line">
        <span>
          {label} <strong>{part.count}</strong> of {part.total}
        </span>
        {started && (
          <span className={part.behind > 0 ? 'goal-status behind' : 'goal-status'}>{status}</span>
        )}
      </p>
      <div
        className="goal-bar"
        role="progressbar"
        aria-label={`${label} goal`}
        aria-valuemin={0}
        aria-valuemax={part.total}
        aria-valuenow={Math.min(part.count, part.total)}
      >
        <span style={{ width: `${Math.min(100, (part.count / part.total) * 100)}%` }} />
        {/* where an even pace would be today */}
        {started && <i style={{ left: `${passed * 100}%` }} aria-hidden="true" />}
      </div>
    </div>
  )
}

// The yearly goal at the top of Home
export default function GoalCard({ watches }) {
  const [goals, setGoals] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(0)

  useEffect(() => {
    const bump = () => setSaved((n) => n + 1)
    window.addEventListener('goal-changed', bump)
    return () => window.removeEventListener('goal-changed', bump)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      const result = await supabase.from('goals').select('*')
      if (cancelled) return
      setError(result.error?.message ?? null)
      if (!result.error) setGoals(result.data)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [saved])

  if (error) return <p className="note note-error">Could not load your goal: {error}</p>
  const progress = goals && goalProgress(watches, goals, todayLagos())
  if (!progress) return null
  const { year, started, passed, movies, seasons } = progress

  return (
    <section className="goal">
      <div className="goal-head">
        <h2>{year} goal</h2>
        {!started && <span className="goal-status">Starts 1 January</span>}
        <button
          type="button"
          className="icon-button"
          aria-label="Edit goal"
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" size={18} />
        </button>
      </div>
      <div className="goal-bars">
        <Bar label="Movies" kind="movies" part={movies} started={started} passed={passed} />
        <Bar label="Seasons" kind="seasons" part={seasons} started={started} passed={passed} />
      </div>
      {started && (
        <p className="goal-rewatches">
          Rewatches this year: {plural(movies.rewatches, 'movie')} {'·'}{' '}
          {plural(seasons.rewatches, 'season')}
        </p>
      )}
      {editing && <GoalSheet progress={progress} onClose={() => setEditing(false)} />}
    </section>
  )
}

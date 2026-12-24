import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { goalProgress, goalStage } from './goal'
import { shareGoal } from './shareGoal'
import { shareFailure } from './shareImage'
import { todayLagos } from './logWatch'
import GoalSheet from './GoalSheet'
import Icon from './Icon'

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`

const percent = (count, total) => Math.min(100, Math.floor((count / total) * 100))

// One goal in its own card: the count, a bar, and how it is going
function Goal({ label, kind, icon, part, started, passed }) {
  const status =
    part.count >= part.total ? 'Done' : part.behind > 0 ? `${part.behind} behind` : 'On track'
  // the month's share of the target, with ~ when it does not divide evenly
  const monthly = `${part.total % 12 ? '~' : ''}${Math.round(part.total / 12)}`
  return (
    <div className={`goal-card goal-${kind}`}>
      <div className="goal-top">
        <h3>
          <Icon name={icon} size={18} />
          {label}
        </h3>
        <span className="goal-pill">
          Goal: {part.total} ({monthly}/mo)
        </span>
      </div>
      <p className="goal-count">
        <strong>{part.count}</strong> / {part.total}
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
      <p className="goal-foot">
        {percent(part.count, part.total)}% {'·'}{' '}
        {started ? (
          <span className={part.behind > 0 ? 'behind' : undefined}>{status}</span>
        ) : (
          'Starts 1 January'
        )}
      </p>
    </div>
  )
}

// Each year can have its own name; one without reads like "2028 Goal"
const HEADINGS = { 2027: "Couch Goals '27" }

// The yearly goal at the top of Home
export default function GoalCard({ watches }) {
  const [goals, setGoals] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(0)
  const [sharing, setSharing] = useState(false)
  const [message, setMessage] = useState('')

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
  // Until both have arrived, the same layout holds its space with the numbers hidden
  const loading = !goals || !watches
  const progress = loading
    ? goalProgress([], [{ goal_year: 0, movies: 1, seasons: 1 }], todayLagos())
    : goalProgress(watches, goals, todayLagos())
  if (!progress) return null
  const { year, started, passed, movies, seasons } = progress
  // both goals together; going past one does not make up for the other
  const overall = percent(
    Math.min(movies.count, movies.total) + Math.min(seasons.count, seasons.total),
    movies.total + seasons.total,
  )

  const today = todayLagos()
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(today),
  )
  // in January, last year's result can still be shared
  const last =
    !loading && today.slice(5, 7) === '01' && year > 2027
      ? goalProgress(watches, goals, `${year - 1}-12-31`)
      : null

  async function share(picture) {
    setSharing(true)
    setMessage('')
    try {
      const result = await shareGoal(picture)
      if (result === 'saved') setMessage('Picture saved to your downloads.')
    } catch (failure) {
      setMessage(shareFailure(failure))
    }
    setSharing(false)
  }

  return (
    <section className={loading ? 'goal goal-loading' : 'goal'} aria-busy={loading}>
      <div className="goal-head">
        <h2>{HEADINGS[year] ?? `${year} Goal`}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Edit goal"
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Share goal"
          disabled={sharing}
          onClick={() => share({ ...progress, month, stage: goalStage(progress, today) })}
        >
          <Icon name="share" size={18} />
        </button>
        <span className="goal-pill">
          {started ? `${overall}% complete` : 'Starts 1 Jan \u00b7 0%'}
        </span>
      </div>
      <div className="goal-cards">
        <Goal label="Movies" kind="movies" icon="film" part={movies} started={started} passed={passed} />
        <Goal label="Seasons" kind="seasons" icon="tv" part={seasons} started={started} passed={passed} />
      </div>
      {started && (
        <p className="goal-rewatches">
          Rewatches this year: {plural(movies.rewatches, 'movie')} {'·'}{' '}
          {plural(seasons.rewatches, 'season')}
        </p>
      )}
      {last && (
        <button
          type="button"
          className="head-link"
          disabled={sharing}
          onClick={() => share({ ...last, stage: 'wrap' })}
        >
          Share your {last.year} wrap-up
        </button>
      )}
      {message && (
        <p className="note" role="status">
          {message}
        </p>
      )}
      {editing && <GoalSheet progress={progress} onClose={() => setEditing(false)} />}
    </section>
  )
}

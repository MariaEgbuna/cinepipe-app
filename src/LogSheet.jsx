import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatDate } from './format'
import {
  todayLagos,
  startMovie,
  addMovie,
  finishMovie,
  dropMovie,
  editMovie,
  deleteMovie,
  showToast,
  day,
  parseRating,
} from './logWatch'
import './LogSheet.css'

const DEVICES = ['Phone', 'Laptop', 'Both']

export function DateField({ label, value, max, onChange }) {
  return (
    <label className="log-field">
      <span>{label}</span>
      <input
        type="date"
        value={value}
        max={max}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function Rating({ text, onText }) {
  const n = parseRating(text)
  // steps of 0.1, so 6.8 is never off by a rounding error
  function step(by) {
    const next = Math.round(((n ?? 7) + by) * 10) / 10
    onText(Math.min(10, Math.max(1, next)).toFixed(1))
  }
  return (
    <div className="log-block">
      <span className="log-label">Rating (optional, 1 to 10)</span>
      <div className="log-rating">
        <button type="button" aria-label="Lower the rating by 0.1" onClick={() => step(-0.1)}>
          &minus;
        </button>
        <input
          type="text"
          inputMode="decimal"
          aria-label="Rating"
          placeholder="6.8"
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
        <button type="button" aria-label="Raise the rating by 0.1" onClick={() => step(0.1)}>
          +
        </button>
      </div>
      {n === undefined && (
        <p className="log-error">Use a number from 1 to 10 with one decimal at most.</p>
      )}
    </div>
  )
}

export function Devices({ value, onChange }) {
  return (
    <div className="log-block">
      <span className="log-label">Watched on</span>
      <div className="log-devices">
        {DEVICES.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === value}
            className={d === value ? 'on' : undefined}
            onClick={() => onChange(d)}
          >
            {d}
          </button>
        ))}
      </div>
    </div>
  )
}

// The bottom sheet for logging a movie. kind says where it starts:
//   log      "Start watching" or "Already watched"
//   ongoing  "Finish" or "Drop" for the movie in progress
//   finish, drop   straight to that form (watch = the watch in progress)
//   edit     change a saved watch (watch = a row from watch_history)
// movie is { code, title, year }. rewatch only adds a line of text.
export default function LogSheet({ movie, kind, watch = null, rewatch = false, onClose }) {
  const dialog = useRef(null)
  const today = todayLagos()
  const [step, setStep] = useState(kind)
  const [ongoing, setOngoing] = useState(kind === 'edit' ? null : watch)
  const [start, setStart] = useState(kind === 'edit' ? day(watch.start_date) : today)
  const [end, setEnd] = useState(kind === 'edit' ? day(watch.end_date) : today)
  const [rating, setRating] = useState(
    kind === 'edit' && watch.rating !== null ? Number(watch.rating).toFixed(1) : '',
  )
  const [review, setReview] = useState(kind === 'edit' ? (watch.review ?? '') : '')
  const [device, setDevice] = useState((kind === 'edit' && watch.device) || 'Phone')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  // From the Library the sheet only knows the movie, so find its watch
  useEffect(() => {
    if (kind !== 'ongoing' || watch) return
    let cancelled = false
    supabase
      .from('now_watching_movies')
      .select('log_id, start_date, is_rewatch')
      .eq('movie_code', movie.code)
      .limit(1)
      .then(({ data, error: err }) => {
        if (cancelled) return
        if (err || !data?.length) setError(err?.message ?? 'No watch in progress was found.')
        else setOngoing(data[0])
      })
    return () => {
      cancelled = true
    }
  }, [kind, watch, movie.code])

  const editing = kind === 'edit'
  const status = editing ? watch.watch_status : null
  const canRate = step === 'new' || step === 'finish' || (editing && status === 'Finished')
  const hasEnd = step === 'new' || step === 'finish' || (editing && status !== 'Ongoing')
  const endLabel = editing && status === 'Dropped' ? 'Dropped' : 'Finished'

  async function run(action, done) {
    setBusy(true)
    setError(null)
    const { error: failed } = await action()
    setBusy(false)
    if (failed) {
      setError(failed)
      return
    }
    showToast(done)
    dialog.current.close()
  }

  function save() {
    const value = parseRating(rating)
    if (value === undefined) return
    const text = review.trim()
    if (step === 'new') {
      run(() => addMovie(movie.code, start || null, end || null, value, text, device), 'Saved.')
    } else if (step === 'finish') {
      run(() => finishMovie(ongoing.log_id, end || null, value, text, device), 'Finished.')
    } else {
      run(
        () =>
          editMovie(
            watch.log_id,
            start || null,
            hasEnd ? end || null : null,
            canRate ? value : null,
            text,
            device,
          ),
        'Saved.',
      )
    }
  }

  const title = {
    log: rewatch ? `Watch ${movie.title} again` : `Log ${movie.title}`,
    start: `Start ${movie.title}`,
    ongoing: movie.title,
    new: rewatch ? 'Log a rewatch' : 'Log a finished watch',
    finish: `Finish ${movie.title}`,
    drop: `Drop ${movie.title}`,
    edit: 'Edit watch',
    delete: 'Delete this watch?',
  }[step]

  const showSub = ['start', 'new', 'finish', 'edit', 'drop'].includes(step)
  const sub = [movie.title, movie.year].filter(Boolean).join(' · ')

  return (
    <dialog
      ref={dialog}
      className="log-sheet"
      aria-label={title}
      // inside the title page, which also listens for a dialog closing
      onClose={(e) => {
        e.stopPropagation()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="log-body">
        <div className="log-grip" aria-hidden="true" />
        <h2 className="log-title">{title}</h2>
        {showSub && <p className="log-sub">{sub}</p>}

        {step === 'log' && (
          <>
            {rewatch && (
              <p className="log-note">
                You have watched this before, so it is marked as a rewatch automatically.
              </p>
            )}
            <div className="log-choices">
              <button type="button" onClick={() => setStep('start')}>
                <strong>Start watching</strong>
                <span>Starts today unless you change the date. Finish or drop it later from Home.</span>
              </button>
              <button type="button" onClick={() => setStep('new')}>
                <strong>Already watched</strong>
                <span>Add a finished watch with a rating and review.</span>
              </button>
            </div>
          </>
        )}

        {step === 'start' && (
          <>
            <div className="log-dates">
              <DateField label="Started" value={start} max={today} onChange={setStart} />
            </div>
            <Devices value={device} onChange={setDevice} />
            <div className="log-row">
              <button
                type="button"
                className="log-btn"
                disabled={busy}
                onClick={() =>
                  run(() => startMovie(movie.code, device, start || null), 'Started. Find it on Home.')
                }
              >
                Start
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                onClick={() => dialog.current.close()}
              >
                Cancel
              </button>
            </div>
          </>
        )}

        {step === 'ongoing' && (
          <>
            {ongoing && (
              <p className="log-sub">
                Started {formatDate(ongoing.start_date)}
                {ongoing.is_rewatch ? ' · Rewatch' : ''}
              </p>
            )}
            <div className="log-row">
              <button
                type="button"
                className="log-btn"
                disabled={!ongoing}
                onClick={() => setStep('finish')}
              >
                Finish
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                disabled={!ongoing}
                onClick={() => setStep('drop')}
              >
                Drop
              </button>
            </div>
          </>
        )}

        {(step === 'new' || step === 'finish' || step === 'edit') && (
          <>
            <div className="log-dates">
              {step === 'finish' ? (
                <div className="log-field">
                  <span>Started</span>
                  <p>{formatDate(ongoing.start_date)}</p>
                </div>
              ) : (
                <DateField label="Started" value={start} max={today} onChange={setStart} />
              )}
              {hasEnd && (
                <DateField label={endLabel} value={end} max={today} onChange={setEnd} />
              )}
            </div>
            {canRate && <Rating text={rating} onText={setRating} />}
            <label className="log-block">
              <span className="log-label">
                {status === 'Dropped' ? 'Note (optional)' : 'Review (optional)'}
              </span>
              <textarea
                rows={3}
                placeholder={status === 'Dropped' ? 'Why did you stop?' : 'What did you think?'}
                value={review}
                onChange={(e) => setReview(e.target.value)}
              />
            </label>
            <Devices value={device} onChange={setDevice} />
            <div className="log-row">
              <button type="button" className="log-btn" disabled={busy} onClick={save}>
                Save
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                onClick={() => dialog.current.close()}
              >
                Cancel
              </button>
            </div>
            {editing && (
              <button type="button" className="log-delete" onClick={() => setStep('delete')}>
                Delete this watch
              </button>
            )}
          </>
        )}

        {step === 'drop' && (
          <>
            <p className="log-note">A dropped watch keeps no rating. It stays in your history.</p>
            <div className="log-dates">
              <DateField label="Dropped on" value={end} max={today} onChange={setEnd} />
            </div>
            <label className="log-block">
              <span className="log-label">Note (optional)</span>
              <textarea
                rows={2}
                placeholder="Why did you stop?"
                value={review}
                onChange={(e) => setReview(e.target.value)}
              />
            </label>
            <div className="log-row">
              <button
                type="button"
                className="log-btn log-btn-danger"
                disabled={busy}
                onClick={() =>
                  run(() => dropMovie(ongoing.log_id, end || null, review.trim()), 'Dropped.')
                }
              >
                Drop
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                onClick={() => dialog.current.close()}
              >
                Cancel
              </button>
            </div>
          </>
        )}

        {step === 'delete' && (
          <>
            <p className="log-note">
              The watch from {formatDate(watch.start_date)} will be removed. A copy stays in
              your recycle bin.
            </p>
            <div className="log-row">
              <button
                type="button"
                className="log-btn log-btn-danger"
                disabled={busy}
                onClick={() => run(() => deleteMovie(watch.log_id), 'Deleted.')}
              >
                Delete
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                onClick={() => setStep('edit')}
              >
                Cancel
              </button>
            </div>
          </>
        )}

        {error && (
          <p className="log-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  )
}

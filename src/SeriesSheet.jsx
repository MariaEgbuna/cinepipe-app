import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatDate, formatRating } from './format'
import {
  todayLagos,
  startSeason,
  addSeason,
  setProgress,
  holdSeason,
  finishSeason,
  dropSeason,
  editSeason,
  deleteSeason,
  showToast,
  day,
  parseRating,
  parseCount,
} from './logWatch'
import { DateField, Rating, Devices } from './LogSheet'
import './LogSheet.css'

const TYPES = ['Background', 'Binge', 'Casual', 'Batch', 'Daily', 'Live']

const label = (n) => `S${String(n).padStart(2, '0')}`

function WatchTypes({ value, onChange }) {
  return (
    <div className="log-block">
      <span className="log-label">How you watch it</span>
      <div className="log-types">
        {TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === value}
            className={t === value ? 'on' : undefined}
            onClick={() => onChange(t)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}

function Count({ label: text, value, onChange, hint }) {
  return (
    <label className="log-field">
      <span>{text}</span>
      <input
        type="text"
        inputMode="numeric"
        placeholder={hint}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

// What one season shows in the list, from its newest watch
function seasonState(row) {
  if (!row) return 'Not started'
  const count = `${row.episodes_watched}/${row.total_episodes}`
  if (row.watch_status === 'Ongoing') return `In progress · ${count}`
  if (row.watch_status === 'On-Hold') return `On hold · ${count}`
  if (row.watch_status === 'Finished') {
    return row.rating !== null ? `Finished · ${formatRating(row.rating)}` : 'Finished'
  }
  return row.watch_status
}

// The bottom sheet for logging one season of a series. kind says where it starts:
//   pick      choose a season, then Start watching or Already watched
//   progress  update the episodes of the season in progress (or resume one on hold)
//   drop      straight to the drop form
//   edit      change a saved season (watch = a row from watch_history)
// series is { code, title, year, seasons }. For progress and drop, watch is the
// season from now_watching_series; from the Library it is looked up here.
export default function SeriesSheet({ series, kind, watch = null, onClose }) {
  const dialog = useRef(null)
  const today = todayLagos()
  const editing = kind === 'edit'
  const [step, setStep] = useState(kind)
  const [rows, setRows] = useState(null)
  const [current, setCurrent] = useState(editing ? null : watch)
  const [season, setSeason] = useState(watch?.season_no ?? null)
  const [total, setTotal] = useState(
    editing ? String(watch.total_episodes) : '',
  )
  const [done, setDone] = useState(
    watch ? String(watch.episodes_watched ?? 0) : '',
  )
  const [wtype, setWtype] = useState((editing && watch.watch_type) || 'Casual')
  const [device, setDevice] = useState((watch && watch.device) || 'Phone')
  const [start, setStart] = useState(editing ? day(watch.start_date) : today)
  const [end, setEnd] = useState(editing ? day(watch.end_date) : today)
  const [rating, setRating] = useState(
    editing && watch.rating !== null ? Number(watch.rating).toFixed(1) : '',
  )
  const [review, setReview] = useState(editing ? (watch.review ?? '') : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  // The picker needs to know how each season stands
  useEffect(() => {
    if (kind !== 'pick') return
    let cancelled = false
    supabase
      .from('watch_history')
      .select('log_id, season_no, watch_status, episodes_watched, total_episodes, rating, is_rewatch')
      .eq('media_type', 'series')
      .eq('code', series.code)
      .then(({ data, error: err }) => {
        if (cancelled) return
        if (err) setError(err.message)
        else setRows(data)
      })
    return () => {
      cancelled = true
    }
  }, [kind, series.code])

  // From the Library the sheet only knows the series, so find its season in progress
  useEffect(() => {
    if (kind !== 'progress' || watch) return
    let cancelled = false
    supabase
      .from('now_watching_series')
      .select('log_id, season_no, episodes_watched, season_episodes, watch_status, start_date, is_rewatch, device')
      .eq('series_code', series.code)
      .eq('watch_status', 'Ongoing')
      .limit(1)
      .then(({ data, error: err }) => {
        if (cancelled) return
        if (err || !data?.length) {
          setError(err?.message ?? 'No season in progress was found.')
          return
        }
        setCurrent(data[0])
        setSeason(data[0].season_no)
        setDone(String(data[0].episodes_watched))
      })
    return () => {
      cancelled = true
    }
  }, [kind, watch, series.code])

  // now_watching_series calls the season size season_episodes
  const size = current ? (current.total_episodes ?? current.season_episodes) : null
  const status = editing ? watch.watch_status : current?.watch_status

  const latest = (n) =>
    rows
      ?.filter((r) => r.season_no === n)
      .sort((a, b) => b.log_id - a.log_id)[0]
  const seenBefore = rows?.some(
    (r) => r.season_no === season && ['Finished', 'Ongoing'].includes(r.watch_status),
  )

  const totalNum = parseCount(total, 1, 500)
  const ratingNum = parseRating(rating)
  const canRate =
    step === 'new' || step === 'finish' || (editing && status === 'Finished')
  const hasEnd =
    step === 'new' || step === 'finish' || (editing && ['Finished', 'Dropped'].includes(status))
  const endLabel = editing && status === 'Dropped' ? 'Dropped' : 'Finished'

  async function run(action, doneText) {
    setBusy(true)
    setError(null)
    const { error: failed } = await action()
    setBusy(false)
    if (failed) {
      setError(failed)
      return
    }
    showToast(doneText)
    dialog.current.close()
  }

  function choose(n) {
    const row = latest(n)
    setError(null)
    setSeason(n)
    if (row && ['Ongoing', 'On-Hold'].includes(row.watch_status)) {
      setCurrent(row)
      setDone(String(row.episodes_watched))
      setStep('progress')
    } else {
      setCurrent(null)
      setTotal(row ? String(row.total_episodes) : '')
      setStep('choose')
    }
  }

  // ---- progress ----
  const doneNum = size ? parseCount(done, 0, size) : undefined
  function stepDone(by) {
    const next = Math.min(size, Math.max(0, (doneNum ?? 0) + by))
    setDone(String(next))
  }
  function saveProgress() {
    if (doneNum === undefined) {
      setError(`Enter a number from 0 to ${size}.`)
      return
    }
    if (doneNum === size) {
      if (status === 'On-Hold') {
        setError(`Resume needs fewer than ${size} episodes. Drop it, or edit it from the title page.`)
        return
      }
      setError(null)
      setRating('')
      setReview('')
      setStep('finish')
      return
    }
    run(
      () => setProgress(current.log_id, doneNum),
      status === 'On-Hold'
        ? `Back to watching ${label(season)}.`
        : `${label(season)} is at ${doneNum}/${size}.`,
    )
  }

  // ---- forms ----
  function save() {
    if (step === 'start') {
      if (totalNum === undefined) return setError('Enter how many episodes this season has.')
      run(
        () => startSeason(series.code, season, totalNum, wtype, device),
        `Started ${label(season)}. Update the episodes from Home.`,
      )
    } else if (step === 'new') {
      if (totalNum === undefined) return setError('Enter how many episodes this season has.')
      if (ratingNum === undefined) return
      run(
        () =>
          addSeason(
            series.code,
            season,
            totalNum,
            start || null,
            end || null,
            ratingNum,
            review.trim(),
            wtype,
            device,
          ),
        'Saved.',
      )
    } else if (step === 'finish') {
      if (ratingNum === undefined) return
      run(
        () => finishSeason(current.log_id, end || null, ratingNum, review.trim(), device),
        `${label(season)} finished.`,
      )
    } else if (step === 'edit') {
      if (totalNum === undefined) return setError('Enter how many episodes this season has.')
      const watched = parseCount(done, 0, totalNum)
      if (status !== 'Finished' && watched === undefined) {
        return setError(`Episodes watched is a number from 0 to ${totalNum}.`)
      }
      if (ratingNum === undefined) return
      run(
        () =>
          editSeason(
            watch.log_id,
            start || null,
            hasEnd ? end || null : null,
            status === 'Finished' ? null : watched,
            totalNum,
            wtype,
            canRate ? ratingNum : null,
            review.trim(),
            device,
          ),
        'Saved.',
      )
    }
  }

  const sn = season ? label(season) : ''
  const title = {
    pick: `Log ${series.title}`,
    choose: `${sn} · ${series.title}`,
    start: `Start ${sn}`,
    new: 'Log a finished season',
    progress: series.title,
    finish: `Finish ${sn}`,
    drop: `Drop ${sn}`,
    edit: 'Edit watch',
    delete: 'Delete this watch?',
  }[step]
  const sub = {
    pick: 'Pick a season',
    progress: current
      ? `${sn}${current.is_rewatch ? ' · Rewatch' : ''} · Started ${formatDate(current.start_date)}`
      : '',
  }[step] ?? [series.title, series.year].filter(Boolean).join(' · ')

  const showTypes = ['start', 'new', 'edit'].includes(step)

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
        <p className="log-sub">{sub}</p>

        {step === 'pick' && (
          <ul className="log-seasons">
            {Array.from({ length: series.seasons }, (_, i) => i + 1).map((n) => (
              <li key={n}>
                <button type="button" disabled={!rows} onClick={() => choose(n)}>
                  <strong>{label(n)}</strong>
                  <span>{seasonState(latest(n))}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === 'choose' && (
          <>
            {seenBefore && (
              <p className="log-note">
                You have watched this season before, so it is marked as a rewatch
                automatically.
              </p>
            )}
            <div className="log-choices">
              <button type="button" onClick={() => setStep('start')}>
                <strong>Start watching</strong>
                <span>Starts today. Update the episodes as you go.</span>
              </button>
              <button type="button" onClick={() => setStep('new')}>
                <strong>Already watched</strong>
                <span>Add a finished season with a rating and review.</span>
              </button>
            </div>
          </>
        )}

        {step === 'progress' && current && (
          <>
            <div className="log-progress" aria-hidden="true">
              <span style={{ width: `${((doneNum ?? 0) / size) * 100}%` }} />
            </div>
            <span className="log-label log-label-gap">Episodes watched</span>
            <div className="log-rating">
              <button type="button" aria-label="One episode fewer" onClick={() => stepDone(-1)}>
                &minus;
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Episodes watched"
                value={done}
                onChange={(e) => setDone(e.target.value)}
              />
              <button type="button" aria-label="One episode more" onClick={() => stepDone(1)}>
                +
              </button>
            </div>
            <p className="log-hint">
              of {size}
              {doneNum === size && '. That finishes the season, and you will add a rating next.'}
            </p>
            <div className="log-row">
              <button type="button" className="log-btn" disabled={busy} onClick={saveProgress}>
                {status === 'On-Hold' ? 'Resume' : doneNum === size ? 'Finish season' : 'Save progress'}
              </button>
              <button
                type="button"
                className="log-btn log-btn-quiet"
                onClick={() => dialog.current.close()}
              >
                Cancel
              </button>
            </div>
            <div className="log-links">
              {status === 'Ongoing' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() => holdSeason(current.log_id), `${sn} is on hold.`)
                  }
                >
                  Put on hold
                </button>
              )}
              <button type="button" className="log-delete" onClick={() => setStep('drop')}>
                Drop this season
              </button>
            </div>
          </>
        )}

        {(step === 'start' || step === 'new' || step === 'finish' || step === 'edit') && (
          <>
            <div className="log-dates">
              {step === 'start' ? (
                <div className="log-field">
                  <span>Started</span>
                  <p>{formatDate(today)}</p>
                </div>
              ) : step === 'finish' ? (
                <div className="log-field">
                  <span>Started</span>
                  <p>{formatDate(current.start_date)}</p>
                </div>
              ) : (
                <DateField label="Started" value={start} max={today} onChange={setStart} />
              )}
              {hasEnd && <DateField label={endLabel} value={end} max={today} onChange={setEnd} />}
            </div>

            {showTypes && (
              <div className="log-dates log-gap">
                {editing && status !== 'Finished' && (
                  <Count label="Episodes watched" value={done} onChange={setDone} />
                )}
                <Count
                  label="Episodes in the season"
                  value={total}
                  onChange={setTotal}
                  hint="8"
                />
              </div>
            )}
            {showTypes && <WatchTypes value={wtype} onChange={setWtype} />}
            {canRate && <Rating text={rating} onText={setRating} />}
            <label className="log-block">
              <span className="log-label">
                {status === 'Dropped' ? 'Note (optional)' : 'Review (optional)'}
              </span>
              <textarea
                rows={2}
                placeholder={status === 'Dropped' ? 'Why did you stop?' : 'What did you think?'}
                value={review}
                onChange={(e) => setReview(e.target.value)}
              />
            </label>
            <Devices value={device} onChange={setDevice} />
            <div className="log-row">
              <button type="button" className="log-btn" disabled={busy} onClick={save}>
                {step === 'start' ? 'Start' : 'Save'}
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

        {step === 'drop' && current && (
          <>
            <p className="log-note">A dropped season keeps no rating. It stays in your history.</p>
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
                  run(() => dropSeason(current.log_id, end || null, review.trim()), 'Dropped.')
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
              {label(watch.season_no)} from {formatDate(watch.start_date)} will be removed. A copy
              stays in your recycle bin.
            </p>
            <div className="log-row">
              <button
                type="button"
                className="log-btn log-btn-danger"
                disabled={busy}
                onClick={() => run(() => deleteSeason(watch.log_id), 'Deleted.')}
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

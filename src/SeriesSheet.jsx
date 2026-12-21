import { useEffect, useState } from 'react'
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
  day,
  parseRating,
  parseCount,
} from './logWatch'
import { Actions, DateField, DeleteForm, Devices, DropForm, Rating, Review, Sheet } from './LogParts'
import { useSheet } from './useSheet'
import { useDraft } from './useDraft'
import { tmdbDetails } from './addTitle'
import { lastChoices, remembering } from './lastChoices'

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
// series is { code, title, year, seasons, tmdbId }. For progress and drop, watch is the
// season in progress.
export default function SeriesSheet({ series, kind, watch = null, onClose }) {
  const { dialog, close, busy, error, setError, run } = useSheet()
  const today = todayLagos()
  const editing = kind === 'edit'
  const [step, setStep] = useState(kind)
  const [rows, setRows] = useState(null)
  const [current, setCurrent] = useState(editing ? null : watch)
  const [season, setSeason] = useState(watch?.season_no ?? null)
  // null until there is a number of your own, so TMDB's can fill the box
  const [typedTotal, setTotal] = useState(editing ? String(watch.total_episodes) : null)
  const [counts, setCounts] = useState(null) // TMDB's episodes for each season
  const [done, setDone] = useState(
    watch ? String(watch.episodes_watched ?? 0) : '',
  )
  const [wtype, setWtype] = useState(
    () => (editing && watch.watch_type) || lastChoices().watchType,
  )
  const [device, setDevice] = useState(() => watch?.device || lastChoices().device)
  const [start, setStart] = useState(editing ? day(watch.start_date) : today)
  const [end, setEnd] = useState(editing ? day(watch.end_date) : today)
  const [rating, setRating] = useState(
    editing && watch.rating !== null ? Number(watch.rating).toFixed(1) : '',
  )

  // The picker needs to know how each season stands
  useEffect(() => {
    if (kind !== 'pick') return
    let cancelled = false
    supabase
      .from('watch_history')
      .select(
        'log_id, season_no, watch_status, episodes_watched, total_episodes, rating, is_rewatch, device, watch_type',
      )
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
  }, [kind, series.code, setError])

  // Asked as the sheet opens, so it is ready once a season is picked. If it
  // fails, the box is simply left for you to fill in.
  useEffect(() => {
    if (kind !== 'pick' || !series.tmdbId) return
    let cancelled = false
    tmdbDetails('series', series.tmdbId).then(({ data }) => {
      if (!cancelled) setCounts(data?.details?.season_episodes ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [kind, series.tmdbId])

  const fromTmdb = typedTotal === null && counts?.[season] ? String(counts[season]) : ''
  const total = typedTotal ?? fromTmdb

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

  // drafts of a saved season are filed under its number, new ones under the
  // series and season
  const logId = editing ? watch.log_id : current?.log_id
  const draftsOf =
    logId && step !== 'new' ? `series:log:${logId}:` : `series:new:${series.code}:${season}:`
  const draft = useDraft(
    draftsOf + (step === 'delete' ? 'edit' : step),
    editing ? (watch.review ?? '') : '',
  )
  const saveAndForget = (action, done) => run(draft.forgetAfter(draftsOf, action), done)

  function choose(n) {
    const row = latest(n)
    setError(null)
    setSeason(n)
    if (row && ['Ongoing', 'On-Hold'].includes(row.watch_status)) {
      setCurrent(row)
      setDone(String(row.episodes_watched))
      setStep('progress')
    } else {
      // a new log starts like the last one for this show, or else like the
      // last one you saved anywhere
      const newest = [...rows].sort((a, b) => b.log_id - a.log_id)
      const last = lastChoices()
      setDevice(newest.find((r) => r.device)?.device ?? last.device)
      setWtype(newest.find((r) => r.watch_type)?.watch_type ?? last.watchType)
      setCurrent(null)
      // a number from an earlier watch of yours comes before TMDB's
      setTotal(row ? String(row.total_episodes) : null)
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
        setError(`Resume needs fewer than ${size} episodes. Drop it, or edit it from the series page.`)
        return
      }
      setError(null)
      setRating('')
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
        remembering({ device, watchType: wtype }, () =>
          startSeason(series.code, season, totalNum, wtype, device, start || null),
        ),
        `Started ${label(season)}. Update the episodes from Home.`,
      )
    } else if (step === 'new') {
      if (totalNum === undefined) return setError('Enter how many episodes this season has.')
      if (ratingNum === undefined) return
      saveAndForget(
        remembering({ device, watchType: wtype }, () =>
          addSeason(
            series.code,
            season,
            totalNum,
            start || null,
            end || null,
            ratingNum,
            draft.value.trim(),
            wtype,
            device,
          ),
        ),
        'Saved.',
      )
    } else if (step === 'finish') {
      if (ratingNum === undefined) return
      saveAndForget(
        remembering({ device }, () =>
          finishSeason(current.log_id, end || null, ratingNum, draft.value.trim(), device),
        ),
        `${label(season)} finished.`,
      )
    } else if (step === 'edit') {
      if (totalNum === undefined) return setError('Enter how many episodes this season has.')
      const watched = parseCount(done, 0, totalNum)
      if (status !== 'Finished' && watched === undefined) {
        return setError(`Episodes watched is a number from 0 to ${totalNum}.`)
      }
      if (ratingNum === undefined) return
      saveAndForget(
        () =>
          editSeason(
            watch.log_id,
            start || null,
            hasEnd ? end || null : null,
            status === 'Finished' ? null : watched,
            totalNum,
            wtype,
            canRate ? ratingNum : null,
            draft.value.trim(),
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
    <Sheet
      dialog={dialog}
      title={title}
      sub={sub}
      error={error}
      onClose={onClose}
    >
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
              <span>Starts today unless you change the date. Update the episodes as you go.</span>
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
          <Actions
            label={status === 'On-Hold' ? 'Resume' : doneNum === size ? 'Finish season' : 'Save progress'}
            busy={busy}
            onConfirm={saveProgress}
            onCancel={close}
          />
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
            {step === 'finish' ? (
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
          {showTypes && fromTmdb && (
            <p className="log-source">From TMDB. Change it if it&rsquo;s wrong.</p>
          )}
          {showTypes && <WatchTypes value={wtype} onChange={setWtype} />}
          {canRate && <Rating text={rating} onText={setRating} />}
          <Review
            key={draft.key}
            draft={draft}
            rows={2}
            dropped={status === 'Dropped'}
          />
          <Devices value={device} onChange={setDevice} />
          <Actions
            label={step === 'start' ? 'Start' : 'Save'}
            busy={busy}
            onConfirm={save}
            onCancel={close}
          />
          {editing && (
            <button type="button" className="log-delete" onClick={() => setStep('delete')}>
              Delete this watch
            </button>
          )}
        </>
      )}

      {step === 'drop' && current && (
        <DropForm
          what="season"
          end={end}
          today={today}
          onEnd={setEnd}
          draft={draft}
          busy={busy}
          onDrop={() =>
            saveAndForget(
              () => dropSeason(current.log_id, end || null, draft.value.trim()),
              'Dropped.',
            )
          }
          onCancel={close}
        />
      )}

      {step === 'delete' && (
        <DeleteForm
          busy={busy}
          onDelete={() => saveAndForget(() => deleteSeason(watch.log_id), 'Deleted.')}
          onCancel={() => setStep('edit')}
        >
          {label(watch.season_no)} from {formatDate(watch.start_date)} will be removed. A copy stays
          in your recycle bin.
        </DeleteForm>
      )}
    </Sheet>
  )
}

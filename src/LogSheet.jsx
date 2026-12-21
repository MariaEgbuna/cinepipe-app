import { useState } from 'react'
import { formatDate } from './format'
import {
  todayLagos,
  startMovie,
  addMovie,
  finishMovie,
  dropMovie,
  editMovie,
  deleteMovie,
  day,
  parseRating,
} from './logWatch'
import { Actions, DateField, DeleteForm, Devices, DropForm, Rating, Review, Sheet } from './LogParts'
import { useSheet } from './useSheet'
import { useDraft } from './useDraft'
import { lastChoices, remembering } from './lastChoices'

// The bottom sheet for logging a movie. kind says where it starts:
//   log      "Start watching" or "Already watched"
//   finish, drop   straight to that form (watch = the watch in progress)
//   edit     change a saved watch (watch = a row from watch_history)
// movie is { code, title, year }. rewatch only adds a line of text.
export default function LogSheet({ movie, kind, watch = null, rewatch = false, onClose }) {
  const { dialog, close, busy, error, run } = useSheet()
  const today = todayLagos()
  const [step, setStep] = useState(kind)
  // the watch in progress, for finish and drop
  const ongoing = kind === 'edit' ? null : watch
  const [start, setStart] = useState(kind === 'edit' ? day(watch.start_date) : today)
  const [end, setEnd] = useState(kind === 'edit' ? day(watch.end_date) : today)
  const [rating, setRating] = useState(
    kind === 'edit' && watch.rating !== null ? Number(watch.rating).toFixed(1) : '',
  )
  const [device, setDevice] = useState(() => watch?.device || lastChoices().device)

  const editing = kind === 'edit'
  const status = editing ? watch.watch_status : null
  const canRate = step === 'new' || step === 'finish' || (editing && status === 'Finished')
  const hasEnd = step === 'new' || step === 'finish' || (editing && status !== 'Ongoing')
  const endLabel = editing && status === 'Dropped' ? 'Dropped' : 'Finished'

  // drafts of a saved watch are filed under its number, new ones under the movie
  const logId = watch?.log_id
  const draftsOf = logId ? `movie:log:${logId}:` : `movie:new:${movie.code}:`
  const draft = useDraft(
    draftsOf + (step === 'delete' ? 'edit' : step),
    editing ? (watch.review ?? '') : '',
  )
  const saveAndForget = (action, done) => run(draft.forgetAfter(draftsOf, action), done)

  function save() {
    const value = parseRating(rating)
    if (value === undefined) return
    const text = draft.value.trim()
    if (step === 'new') {
      saveAndForget(
        remembering({ device }, () =>
          addMovie(movie.code, start || null, end || null, value, text, device),
        ),
        'Saved.',
      )
    } else if (step === 'finish') {
      saveAndForget(
        remembering({ device }, () =>
          finishMovie(ongoing.log_id, end || null, value, text, device),
        ),
        'Finished.',
      )
    } else {
      saveAndForget(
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
    new: rewatch ? 'Log a rewatch' : 'Log a finished watch',
    finish: `Finish ${movie.title}`,
    drop: `Drop ${movie.title}`,
    edit: 'Edit watch',
    delete: 'Delete this watch?',
  }[step]

  const showSub = ['start', 'new', 'finish', 'edit', 'drop'].includes(step)
  const sub = [movie.title, movie.year].filter(Boolean).join(' · ')

  return (
    <Sheet
      dialog={dialog}
      title={title}
      sub={showSub ? sub : null}
      error={error}
      onClose={onClose}
    >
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
          <Actions
            label="Start"
            busy={busy}
            onConfirm={() =>
              run(
                remembering({ device }, () => startMovie(movie.code, device, start || null)),
                'Started. Find it on Home.',
              )
            }
            onCancel={close}
          />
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
          <Review
            key={draft.key}
            draft={draft}
            rows={3}
            dropped={status === 'Dropped'}
          />
          <Devices value={device} onChange={setDevice} />
          <Actions
            label="Save"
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

      {step === 'drop' && (
        <DropForm
          what="watch"
          end={end}
          today={today}
          onEnd={setEnd}
          draft={draft}
          busy={busy}
          onDrop={() =>
            saveAndForget(
              () => dropMovie(ongoing.log_id, end || null, draft.value.trim()),
              'Dropped.',
            )
          }
          onCancel={close}
        />
      )}

      {step === 'delete' && (
        <DeleteForm
          busy={busy}
          onDelete={() => saveAndForget(() => deleteMovie(watch.log_id), 'Deleted.')}
          onCancel={() => setStep('edit')}
        >
          The watch from {formatDate(watch.start_date)} will be removed. A copy stays in your
          recycle bin.
        </DeleteForm>
      )}
    </Sheet>
  )
}

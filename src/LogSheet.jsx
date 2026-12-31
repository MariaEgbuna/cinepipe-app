import { useState } from 'react'
import { formatDate } from './format'
import {
  startMovie,
  addMovie,
  finishMovie,
  dropMovie,
  editMovie,
  deleteMovie,
  parseRating,
} from './logWatch'
import {
  Actions,
  DateField,
  DeleteForm,
  Devices,
  DropForm,
  LogChoices,
  Sheet,
  WatchForm,
} from './LogParts'
import { useSheet } from './useSheet'
import LastTime from './LastTime'
import { useDraft } from './useDraft'
import { remembering } from './lastChoices'
import { useWatchFields } from './useWatchFields'

// The bottom sheet for logging a movie. kind says where it starts:
//   log      "Start watching" or "Already watched"
//   finish, drop   straight to that form (watch = the watch in progress)
//   edit     change a saved watch (watch = a row from watch_history)
// movie is { code, title, year }. rewatch only adds a line of text.
export default function LogSheet({ movie, kind, watch = null, rewatch = false, onClose }) {
  const { dialog, close, busy, error, run } = useSheet()
  const [step, setStep] = useState(kind)
  // the watch in progress, for finish and drop
  const ongoing = kind === 'edit' ? null : watch
  const editing = kind === 'edit'
  const fields = useWatchFields(watch, editing)
  const { today, start, setStart, end, setEnd, rating, device, setDevice } = fields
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
        `${movie.title} saved.`,
      )
    } else if (step === 'finish') {
      saveAndForget(
        remembering({ device }, () =>
          finishMovie(ongoing.log_id, end || null, value, text, device),
        ),
        `${movie.title} finished.`,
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
        `${movie.title} saved.`,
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
        <LogChoices
          note={
            rewatch
              ? 'You have watched this before, so it is marked as a rewatch automatically.'
              : null
          }
          startHint="Starts today unless you change the date. Finish or drop it later from Home."
          finishedHint="Add a finished watch with a rating and review."
          onStart={() => setStep('start')}
          onFinished={() => setStep('new')}
        />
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
                `Started ${movie.title}. Find it on Home.`,
              )
            }
            onCancel={close}
          />
        </>
      )}

      {(step === 'new' || step === 'finish' || step === 'edit') && (
        <WatchForm
          fields={fields}
          lastTime={
            (step === 'new' || step === 'finish') && (
              <LastTime code={movie.code} rating={fields.rating} />
            )
          }
          startedOn={step === 'finish' ? ongoing.start_date : undefined}
          hasEnd={hasEnd}
          endLabel={endLabel}
          canRate={canRate}
          draft={draft}
          rows={3}
          dropped={status === 'Dropped'}
          saveLabel="Save"
          busy={busy}
          onSave={save}
          onCancel={close}
          onDelete={editing ? () => setStep('delete') : undefined}
        />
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
              `${movie.title} dropped.`,
            )
          }
          onCancel={close}
        />
      )}

      {step === 'delete' && (
        <DeleteForm
          busy={busy}
          onDelete={() => saveAndForget(() => deleteMovie(watch.log_id), `${movie.title} deleted.`)}
          onCancel={() => setStep('edit')}
        >
          The watch from {formatDate(watch.start_date)} will be removed. A copy stays in your
          recycle bin.
        </DeleteForm>
      )}
    </Sheet>
  )
}

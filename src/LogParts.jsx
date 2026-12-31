import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { formatDate, formatRating } from './format'
import { parseRating } from './logWatch'
import './LogSheet.css'

// The pieces shared by the movie sheet and the series sheet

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
    onText(formatRating(Math.min(10, Math.max(1, next))))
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

// The sheet itself: a dialog with a title, an optional line under it and any error.
// Leave sub as null to show no line.
export function Sheet({ dialog, title, sub, error, onClose, children }) {
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [dialog])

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
        {sub !== null && <p className="log-sub">{sub}</p>}

        {children}

        {error && (
          <p className="log-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  )
}

// The main button and Cancel, side by side
export function Actions({ label, danger = false, busy, onConfirm, onCancel }) {
  return (
    <div className="log-row">
      <button
        type="button"
        className={danger ? 'log-btn log-btn-danger' : 'log-btn'}
        disabled={busy}
        onClick={onConfirm}
      >
        {label}
      </button>
      <button type="button" className="log-btn log-btn-quiet" onClick={onCancel}>
        Cancel
      </button>
    </div>
  )
}

// same width as the phone layout in the stylesheet
const phone = window.matchMedia('(max-width: 760px)')
function watchPhone(onChange) {
  phone.addEventListener('change', onChange)
  return () => phone.removeEventListener('change', onChange)
}

// The review box. On a phone, tapping it opens a full screen to write in.
// On a dropped watch it asks for a note instead.
// draft comes from useDraft. Give this key={draft.key}, so each form checks
// for itself whether it opened with a draft.
export function Review({ draft, rows, dropped = false }) {
  const [restored] = useState(draft.stored)
  const id = useId()
  const isPhone = useSyncExternalStore(watchPhone, () => phone.matches)
  const writer = useRef(null)
  const area = useRef(null)
  const [writing, setWriting] = useState(false)
  const name = dropped ? 'Note' : 'Review'
  const hint = dropped ? 'Why did you stop?' : 'What did you think?'

  // opened and focused inside the tap, or the keyboard does not come up
  function openWriter() {
    writer.current.showModal()
    const box = area.current
    box.focus()
    box.setSelectionRange(box.value.length, box.value.length)
    setWriting(true)
  }

  // keep the writing screen above the keyboard
  useEffect(() => {
    const view = window.visualViewport
    if (!writing || !view) return
    const screen = writer.current
    function fit() {
      screen.style.height = `${view.height}px`
      screen.style.top = `${view.offsetTop}px`
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [writing])

  return (
    <div className="log-block log-review">
      <div className="log-label-row">
        <label className="log-label" htmlFor={id}>
          {dropped ? 'Note (optional)' : 'Review (optional)'}
        </label>
        {restored && draft.changed && (
          <p className="log-draft">
            Draft restored
            <button type="button" onClick={draft.clear}>
              Clear it
            </button>
          </p>
        )}
      </div>
      <textarea
        id={id}
        rows={rows}
        placeholder={hint}
        value={draft.value}
        readOnly={isPhone}
        onClick={isPhone ? openWriter : undefined}
        onKeyDown={isPhone ? (e) => e.key === 'Enter' && (e.preventDefault(), openWriter()) : undefined}
        onChange={(e) => draft.change(e.target.value)}
      />
      {/* a dialog, so Back closes it (see backClosesPopups.js) */}
      <dialog
        ref={writer}
        className="log-writer"
        aria-label={name}
        // the sheet around it must not think it was closed too
        onClose={(e) => {
          e.stopPropagation()
          setWriting(false)
        }}
      >
        <div className="log-writer-head">
          <strong>{name}</strong>
          <button type="button" onClick={() => writer.current.close()}>
            Done
          </button>
        </div>
        <textarea
          ref={area}
          aria-label={name}
          placeholder={hint}
          value={draft.value}
          onChange={(e) => draft.change(e.target.value)}
        />
      </dialog>
    </div>
  )
}

// Drop: the date it was dropped and a note. what is "watch" or "season".
export function DropForm({ what, end, today, onEnd, draft, busy, onDrop, onCancel }) {
  return (
    <>
      <p className="log-note">A dropped {what} keeps no rating. It stays in your history.</p>
      <div className="log-dates">
        <DateField label="Dropped on" value={end} max={today} onChange={onEnd} />
      </div>
      <Review key={draft.key} draft={draft} rows={2} dropped />
      <Actions label="Drop" danger busy={busy} onConfirm={onDrop} onCancel={onCancel} />
    </>
  )
}

// Delete: says what goes, then asks to confirm
export function DeleteForm({ children, busy, onDelete, onCancel }) {
  return (
    <>
      <p className="log-note">{children}</p>
      <Actions label="Delete" danger busy={busy} onConfirm={onDelete} onCancel={onCancel} />
    </>
  )
}

// The first choice for a new log: start watching, or add a finished watch.
// note is the line about rewatches, or null.
export function LogChoices({ note, startHint, finishedHint, onStart, onFinished }) {
  return (
    <>
      {note && <p className="log-note">{note}</p>}
      <div className="log-choices">
        <button type="button" onClick={onStart}>
          <strong>Start watching</strong>
          <span>{startHint}</span>
        </button>
        <button type="button" onClick={onFinished}>
          <strong>Already watched</strong>
          <span>{finishedHint}</span>
        </button>
      </div>
    </>
  )
}

// The form for starting, finishing or editing a watch. fields comes from
// useWatchFields. startedOn is set when the start date is already saved and
// only shown. children go between the dates and the rating. Give onDelete only
// when editing.
export function WatchForm({
  fields,
  startedOn,
  hasEnd,
  endLabel,
  canRate,
  draft,
  rows,
  dropped,
  saveLabel,
  busy,
  onSave,
  onCancel,
  onDelete,
  lastTime,
  children,
}) {
  const { today, start, setStart, end, setEnd, rating, setRating, device, setDevice } = fields
  return (
    <>
      {/* one column on a phone; on a wide screen the review sits to the right */}
      <div className="log-form">
        <div className="log-form-top">
          <div className="log-dates">
            {startedOn !== undefined ? (
              <div className="log-field">
                <span>Started</span>
                <p>{formatDate(startedOn)}</p>
              </div>
            ) : (
              <DateField label="Started" value={start} max={today} onChange={setStart} />
            )}
            {hasEnd && <DateField label={endLabel} value={end} max={today} onChange={setEnd} />}
          </div>
          {children}
          {canRate && <Rating text={rating} onText={setRating} />}
          {lastTime}
        </div>
        <Review key={draft.key} draft={draft} rows={rows} dropped={dropped} />
        <Devices value={device} onChange={setDevice} />
      </div>
      <Actions label={saveLabel} busy={busy} onConfirm={onSave} onCancel={onCancel} />
      {onDelete && (
        <button type="button" className="log-delete" onClick={onDelete}>
          Delete this watch
        </button>
      )}
    </>
  )
}

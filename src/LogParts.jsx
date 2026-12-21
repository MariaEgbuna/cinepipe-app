import { useEffect, useId, useState } from 'react'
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

// The review box. On a dropped watch it asks for a note instead.
// draft comes from useDraft. Give this key={draft.key}, so each form checks
// for itself whether it opened with a draft.
export function Review({ draft, rows, dropped = false }) {
  const [restored] = useState(draft.stored)
  const id = useId()
  return (
    <div className="log-block">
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
        placeholder={dropped ? 'Why did you stop?' : 'What did you think?'}
        value={draft.value}
        onChange={(e) => draft.change(e.target.value)}
      />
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

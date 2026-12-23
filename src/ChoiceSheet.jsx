// The "Show ▾" button and the small card of choices behind it, as used by
// Rankings and Rewatch.

export function ChoiceButton({ showing, open, onClick, children }) {
  return (
    <button
      type="button"
      className="rw-choice"
      aria-label={`Filters, showing ${showing}`}
      aria-expanded={open}
      onClick={onClick}
    >
      {children} {'\u25BE'}
    </button>
  )
}

// Each group is { label, name, value, onChange, options }, where name is read
// aloud and an option is { id, label, count }. count is left out if not needed.
export function ChoiceSheet({ groups, onClose }) {
  return (
    <>
      <div className="rw-shade" data-back onClick={onClose} />
      <div className="rw-sheet" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        {groups.map((group) => (
          <ChoiceGroup key={group.label} {...group} />
        ))}
        <button type="button" className="rw-done" onClick={onClose}>
          Done
        </button>
      </div>
    </>
  )
}

function ChoiceGroup({ label, name, value, onChange, options }) {
  return (
    <>
      <p className="sheet-label">{label}</p>
      <div className="rw-filters" role="group" aria-label={name}>
        {options.map((option) => (
          <button
            key={String(option.id)}
            type="button"
            className={value === option.id ? 'rw-pill active' : 'rw-pill'}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
            {option.count !== undefined && (
              <>
                {' '}
                <span className="rw-count">{option.count}</span>
              </>
            )}
          </button>
        ))}
      </div>
    </>
  )
}

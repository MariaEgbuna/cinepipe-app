// A two-way switch. Without options, it is the Movies / Series one.
// segmented is the white, joined-up look; otherwise each choice is a chip.
export default function Toggle({ view, onChange, movies, series, options, segmented = false }) {
  const choices = options ?? [
    { id: 'movies', label: 'Movies', count: movies },
    { id: 'series', label: 'Series', count: series },
  ]
  return (
    <div className={segmented ? 'toggle segmented' : 'toggle'}>
      {choices.map((o) => (
        <button
          key={o.id}
          type="button"
          className={view === o.id ? 'toggle-btn active' : 'toggle-btn'}
          aria-pressed={view === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.label}
          {o.count !== undefined && ` ${o.count}`}
        </button>
      ))}
    </div>
  )
}

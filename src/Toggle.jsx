// A two-way switch. Without options, it is the Movies / Series one.
export default function Toggle({ view, onChange, movies, series, options }) {
  const choices = options ?? [
    { id: 'movies', label: 'Movies', count: movies },
    { id: 'series', label: 'Series', count: series },
  ]
  return (
    <div className="toggle">
      {choices.map((o) => (
        <button
          key={o.id}
          type="button"
          className={view === o.id ? 'toggle-btn active' : 'toggle-btn'}
          aria-pressed={view === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.label} {o.count}
        </button>
      ))}
    </div>
  )
}

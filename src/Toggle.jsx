// The Movies / Series switch used by Library and Rewatch
export default function Toggle({ view, onChange, movies, series }) {
  const options = [
    { id: 'movies', label: 'Movies', count: movies },
    { id: 'series', label: 'Series', count: series },
  ]
  return (
    <div className="toggle">
      {options.map((o) => (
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

export default function Pager({ page, total, setPage }) {
  if (total <= 1) return null

  // Go to the new page and back to the top of the screen
  function go(next) {
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" disabled={page === 1} onClick={() => go(page - 1)}>
        Previous
      </button>
      <label>
        Page{' '}
        <select value={page} onChange={(e) => go(Number(e.target.value))}>
          {Array.from({ length: total }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>{' '}
        of {total}
      </label>
      <button type="button" disabled={page === total} onClick={() => go(page + 1)}>
        Next
      </button>
    </nav>
  )
}

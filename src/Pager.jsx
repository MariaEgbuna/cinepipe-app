export default function Pager({ page, total, setPage, stay = false }) {
  if (total <= 1) return null

  // Go to the new page and back to the top of the screen, unless the list
  // asks to stay where it is
  function go(next) {
    setPage(next)
    if (!stay) window.scrollTo({ top: 0 })
  }

  return (
    <nav className="pager" aria-label="Pages">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page === 1}
        onClick={() => go(page - 1)}
      >
        &#8249;
      </button>
      <select
        aria-label="Page"
        value={page}
        onChange={(e) => go(Number(e.target.value))}
      >
        {Array.from({ length: total }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1} / {total}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="Next page"
        disabled={page === total}
        onClick={() => go(page + 1)}
      >
        &#8250;
      </button>
    </nav>
  )
}
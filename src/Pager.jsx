import { useState } from 'react'

export const PAGE_SIZE = 24

// Splits a list into pages. When resetKey changes (a new search,
// or Movies / Series), you start again on page 1.
export function usePages(items, resetKey) {
  const [state, setState] = useState({ key: resetKey, page: 1 })
  if (state.key !== resetKey) setState({ key: resetKey, page: 1 })

  const total = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const page = Math.min(state.key === resetKey ? state.page : 1, total)

  return {
    page,
    total,
    pageItems: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    setPage: (next) => setState({ key: resetKey, page: next }),
  }
}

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

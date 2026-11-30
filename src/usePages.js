import { useState } from 'react'

const PAGE_SIZE = 24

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

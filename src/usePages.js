import { useState } from 'react'

export const PAGE_SIZE = 24

// later is how many go on each page after the first, if that differs
export function usePages(items, resetKey, size = PAGE_SIZE, later = size) {
  const [state, setState] = useState({ key: resetKey, page: 1 })
  if (state.key !== resetKey) setState({ key: resetKey, page: 1 })

  const total = 1 + Math.max(0, Math.ceil((items.length - size) / later))
  const page = Math.min(state.key === resetKey ? state.page : 1, total)
  const start = page === 1 ? 0 : size + (page - 2) * later

  return {
    page,
    total,
    start, // how many come before this page
    pageItems: items.slice(start, start + (page === 1 ? size : later)),
    setPage: (next) => setState({ key: resetKey, page: next }),
  }
}

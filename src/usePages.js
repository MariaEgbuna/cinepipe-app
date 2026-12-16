import { useState } from 'react'

const PAGE_SIZE = 24

export function usePages(items, resetKey, size = PAGE_SIZE) {
  const [state, setState] = useState({ key: resetKey, page: 1 })
  if (state.key !== resetKey) setState({ key: resetKey, page: 1 })

  const total = Math.max(1, Math.ceil(items.length / size))
  const page = Math.min(state.key === resetKey ? state.page : 1, total)

  return {
    page,
    total,
    pageItems: items.slice((page - 1) * size, page * size),
    setPage: (next) => setState({ key: resetKey, page: next }),
  }
}

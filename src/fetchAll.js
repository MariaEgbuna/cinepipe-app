import { supabase } from './supabaseClient'

const BATCH = 1000

// Supabase returns a limited number of rows per request (1000 by default),
// so keep asking until a short batch comes back.
// For views with media_type and log_id columns.
export async function fetchAll(view) {
  const rows = []
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await supabase
      .from(view)
      .select('*')
      .order('media_type')
      .order('log_id')
      .range(from, from + BATCH - 1)
    if (error) return { error }
    rows.push(...data)
    if (data.length < BATCH) return { data: rows }
  }
}

// The same for any other query. build() returns a new query each time, and
// it has to end its order on a unique column, so no row is skipped or doubled.
export async function fetchPaged(build) {
  const rows = []
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await build().range(from, from + BATCH - 1)
    if (error) return { error }
    rows.push(...data)
    if (data.length < BATCH) return { data: rows }
  }
}

// Every movie or series in the library, in title order
export const fetchLibrary = (view, columns) =>
  fetchPaged(() =>
    supabase
      .from(view)
      .select(columns)
      .order('title')
      .order(view === 'library_movies' ? 'movie_code' : 'series_code'),
  )

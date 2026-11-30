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

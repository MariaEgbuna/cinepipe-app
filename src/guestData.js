// What visitors load. These views hold no dates, reviews or statuses
// (sql/app-guest.sql).
import { supabase } from './supabaseClient'
import { fetchPaged } from './fetchAll'

// Every rating, shaped like watch history so Rankings can use it. Only the
// year is known, so ties are broken by name (tie) instead of by date.
export async function fetchGuestRatings(titles) {
  const { data, error } = await fetchPaged(() =>
    supabase
      .from('guest_ratings')
      .select('*')
      .order('media_type')
      .order('code')
      .order('season_no'),
  )
  if (error) return { error }
  return {
    data: data.map((r) => ({
      ...r,
      log_id: 0,
      start_date: `${r.year}-01-01`,
      end_date: null,
      is_rewatch: false,
      tie: titles.get(`${r.media_type}:${r.code}`)?.title ?? r.code,
    })),
  }
}

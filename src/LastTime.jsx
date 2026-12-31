import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { formatDate } from './format'
import { parseRating } from './logWatch'

// What you gave it last time. It stays hidden until you have rated this watch,
// so the old score does not sway the new one. season is left out for a movie.
export default function LastTime({ code, season = null, rating }) {
  const [last, setLast] = useState(null)

  useEffect(() => {
    let cancelled = false
    let query = supabase
      .from('watch_history')
      .select('rating,review,end_date')
      .eq('media_type', season === null ? 'movie' : 'series')
      .eq('code', code)
      .eq('watch_status', 'Finished')
      .not('rating', 'is', null)
    if (season !== null) query = query.eq('season_no', season)
    query
      .order('end_date', { ascending: false, nullsFirst: false })
      .order('log_id', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!cancelled) setLast(data?.[0] ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [code, season])

  if (!last || !parseRating(rating)) return null
  return (
    <p className="log-note">
      Last time{last.end_date ? ` (${formatDate(last.end_date)})` : ''}: {Number(last.rating).toFixed(1)}
      {last.review && <><br />{last.review}</>}
    </p>
  )
}

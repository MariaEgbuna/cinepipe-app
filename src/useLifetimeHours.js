import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useWatchChanges } from './logWatch'

// Every hour I have watched, movies and series together, for the profile
// button in the sidebar. It stays null until the number arrives, and if it
// cannot be read the button simply shows my name alone.
// enabled is false for visitors, who cannot read the totals
export function useLifetimeHours(enabled) {
  const [hours, setHours] = useState(null)
  const changes = useWatchChanges()

  useEffect(() => {
    if (!supabase || !enabled) return
    let current = true
    supabase
      .from('lifetime_totals')
      .select('hours')
      .then(({ data, error }) => {
        if (!current || error || !data) return
        const total = data.reduce((sum, row) => sum + (Number(row.hours) || 0), 0)
        setHours(Math.round(total))
      })
    return () => {
      current = false
    }
  }, [changes, enabled])

  return hours
}

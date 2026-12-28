import { useState } from 'react'
import { day, todayLagos } from './logWatch'
import { lastChoices } from './lastChoices'
import { formatRating } from './format'

// The boxes both logging sheets have: the two dates, the rating and the device.
// Editing starts from the saved watch, a new log from today.
export function useWatchFields(watch, editing) {
  const today = todayLagos()
  const [start, setStart] = useState(editing ? day(watch.start_date) : today)
  const [end, setEnd] = useState(editing ? day(watch.end_date) : today)
  const [rating, setRating] = useState(
    editing && watch.rating !== null ? formatRating(watch.rating) : '',
  )
  const [device, setDevice] = useState(() => watch?.device || lastChoices().device)
  return { today, start, setStart, end, setEnd, rating, setRating, device, setDevice }
}

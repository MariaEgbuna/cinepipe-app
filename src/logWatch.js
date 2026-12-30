import { useEffect, useState } from 'react'
import { callDatabase } from './database'

const CHANGED = 'watches-changed'

// Today in Lagos, like "2026-12-06"
export function todayLagos() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
}

// "2026-12-06T00:00:00" gives "2026-12-06", for a date input
export const day = (iso) => (iso ? String(iso).slice(0, 10) : '')

// "6.8" gives 6.8, "" gives null, anything else gives undefined
export function parseRating(text) {
  const t = text.trim()
  if (t === '') return null
  if (!/^\d{1,2}(\.\d)?$/.test(t)) return undefined
  const n = Number(t)
  return n >= 1 && n <= 10 ? n : undefined
}

// A whole number from min to max in a text box, otherwise undefined
export function parseCount(text, min, max) {
  const t = String(text).trim()
  if (!/^\d{1,3}$/.test(t)) return undefined
  const n = Number(t)
  return n >= min && n <= max ? n : undefined
}

// Tells every screen to load again, after something is added to the library
export const libraryChanged = () => window.dispatchEvent(new Event(CHANGED))

// A short message at the bottom of the screen, like showToast('Saved.')
// action adds a button to it: { label: 'Undo', run }
export function showToast(text, action) {
  window.dispatchEvent(new CustomEvent('toast', { detail: { text, action } }))
}

// The same, marked as something that failed
export function showError(text) {
  window.dispatchEvent(new CustomEvent('toast', { detail: { text, failed: true } }))
}

// Counts up each time a watch is added, changed or deleted. A screen that
// lists the count in its load effect loads again.
export function useWatchChanges() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const bump = () => setCount((n) => n + 1)
    window.addEventListener(CHANGED, bump)
    return () => window.removeEventListener(CHANGED, bump)
  }, [])
  return count
}

// Calls one of the logging functions in the database (see sql/app-logging.sql)
const call = (name, args) => callDatabase(name, args, CHANGED)

export const startMovie = (code, device, start) =>
  call('start_movie_watch', { p_movie_code: code, p_device: device, p_start_date: start })

export const addMovie = (code, start, end, rating, review, device) =>
  call('add_movie_watch', {
    p_movie_code: code,
    p_start_date: start,
    p_end_date: end,
    p_rating: rating,
    p_review: review,
    p_device: device,
  })

export const finishMovie = (logId, end, rating, review, device) =>
  call('finish_movie_watch', {
    p_log_id: logId,
    p_end_date: end,
    p_rating: rating,
    p_review: review,
    p_device: device,
  })

export const dropMovie = (logId, end, note) =>
  call('drop_movie_watch', { p_log_id: logId, p_end_date: end, p_note: note })

export const editMovie = (logId, start, end, rating, review, device) =>
  call('edit_movie_watch', {
    p_log_id: logId,
    p_start_date: start,
    p_end_date: end,
    p_rating: rating,
    p_review: review,
    p_device: device,
  })

export const deleteMovie = (logId) => call('delete_movie_watch', { p_log_id: logId })

// ---- series: one season at a time ----

export const startSeason = (code, season, episodes, watchType, device, start) =>
  call('start_series_season', {
    p_series_code: code,
    p_season_no: season,
    p_total_episodes: episodes,
    p_watch_type: watchType,
    p_device: device,
    p_start_date: start,
  })

export const addSeason = (code, season, episodes, start, end, rating, review, watchType, device) =>
  call('add_series_season', {
    p_series_code: code,
    p_season_no: season,
    p_total_episodes: episodes,
    p_start_date: start,
    p_end_date: end,
    p_rating: rating,
    p_review: review,
    p_watch_type: watchType,
    p_device: device,
  })

export const setProgress = (logId, episodes) =>
  call('update_series_progress', { p_log_id: logId, p_episodes_watched: episodes })

export const holdSeason = (logId) => call('hold_series_season', { p_log_id: logId })

export const finishSeason = (logId, end, rating, review, device) =>
  call('finish_series_season', {
    p_log_id: logId,
    p_end_date: end,
    p_rating: rating,
    p_review: review,
    p_device: device,
  })

export const dropSeason = (logId, end, note) =>
  call('drop_series_season', { p_log_id: logId, p_end_date: end, p_note: note })

export const editSeason = (logId, start, end, watched, total, watchType, rating, review, device) =>
  call('edit_series_season', {
    p_log_id: logId,
    p_start_date: start,
    p_end_date: end,
    p_episodes_watched: watched,
    p_total_episodes: total,
    p_watch_type: watchType,
    p_rating: rating,
    p_review: review,
    p_device: device,
  })

export const deleteSeason = (logId) => call('delete_series_season', { p_log_id: logId })

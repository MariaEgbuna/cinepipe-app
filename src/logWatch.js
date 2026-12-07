import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const CHANGED = 'watches-changed'

// Today in Lagos, like "2026-12-06"
export function todayLagos() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
}

// A short message at the bottom of the screen, like showToast('Saved.')
export function showToast(text) {
  window.dispatchEvent(new CustomEvent('toast', { detail: text }))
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
async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) return { error: error.message }
  window.dispatchEvent(new Event(CHANGED))
  return { data }
}

export const startMovie = (code, device) =>
  call('start_movie_watch', { p_movie_code: code, p_device: device, p_start_date: null })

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

// Searching TMDB and adding, refreshing and removing titles. Anything that
// needs TMDB goes through the tmdb Edge Function, so the key never reaches
// the browser.
import { supabase } from './supabaseClient'

const UNREACHABLE = "Couldn't reach the server. Check your internet and try again."

// Calls the function. Gives back { data } or { error: 'a message to show' }
async function ask(body) {
  if (!navigator.onLine) return { error: 'You are offline. Connect and try again.' }
  const { data, error } = await supabase.functions.invoke('tmdb', { body, timeout: 30000 })
  if (!error) return { data }

  // The function answered with an error: its message is in the reply
  if (error.name === 'FunctionsHttpError') {
    const reply = await error.context.json().catch(() => null)
    return { error: reply?.error ?? reply?.message ?? 'Something went wrong. Try again.' }
  }
  return { error: UNREACHABLE }
}

export const searchTmdb = (type, query) => ask({ action: 'search', type, query })

export const tmdbDetails = (type, id) => ask({ action: 'details', type, tmdb_id: id })

// answer is { seen } for a movie and { seasons_before } for a series
export const addToLibrary = (type, id, answer) =>
  ask({ action: 'add', type, tmdb_id: id, ...answer })

// Gets what TMDB says now. data is { title, changes: [...] }
export const refreshTitle = (type, id) => ask({ action: 'refresh', type, tmdb_id: id })

// Only works for a title with no logged watches. No TMDB needed
export async function removeTitle(type, code) {
  if (!navigator.onLine) return { error: 'You are offline. Connect and try again.' }
  const { data, error } = await supabase.rpc('remove_title', {
    p_type: type === 'movie' ? 'Movie' : 'Series',
    p_code: code,
  })
  return error ? { error: error.message } : { data }
}

// What you already have: tmdb_id -> code, for movies and for series
export async function loadOwned() {
  async function read(view, code) {
    const found = new Map()
    // Supabase returns 1000 rows at most per request
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from(view)
        .select(`tmdb_id, ${code}`)
        .order('tmdb_id')
        .range(from, from + 999)
      if (error) return { error }
      for (const row of data) found.set(row.tmdb_id, row[code])
      if (data.length < 1000) return { found }
    }
  }
  const [movie, series] = await Promise.all([
    read('library_movies', 'movie_code'),
    read('library_series', 'series_code'),
  ])
  const failed = movie.error || series.error
  if (failed) return { error: failed.message }
  return { movie: movie.found, series: series.found }
}

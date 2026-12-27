// My lists: loading them, the sums behind their progress, and the calls that
// change them (see sql/app-lists.sql). Nothing here runs until a screen asks.
import { useEffect, useState } from 'react'
import { callDatabase } from './database'
import { supabase } from './supabaseClient'
import { statusTone } from './format'

const CHANGED = 'lists-changed'
const BATCH = 1000

// Counts up each time a list changes. A screen that lists the count in its
// load effect loads again.
export function useListChanges() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const bump = () => setCount((n) => n + 1)
    window.addEventListener(CHANGED, bump)
    return () => window.removeEventListener(CHANGED, bump)
  }, [])
  return count
}

// { lists, items } or { error }. Favorites is the first list.
export async function fetchLists() {
  if (!supabase) return { error: 'Missing Supabase settings.' }
  const lists = await supabase.from('lists').select('list_id, name, is_favorites')
  if (lists.error) return { error: lists.error.message }
  const items = []
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await supabase
      .from('list_items')
      .select('list_id, media_type, code, position')
      .order('list_id')
      .order('position')
      .range(from, from + BATCH - 1)
    if (error) return { error: error.message }
    items.push(...data)
    if (data.length < BATCH) break
  }
  return { lists: lists.data, items }
}

// The lists, and which of them hold this one title (for the title page)
async function fetchMemberships(type, code) {
  if (!supabase) return { error: 'Missing Supabase settings.' }
  const [lists, held] = await Promise.all([
    supabase.from('lists').select('list_id, name, is_favorites'),
    supabase
      .from('list_items')
      .select('list_id')
      .eq('media_type', type)
      .eq('code', String(code)),
  ])
  const failed = lists.error || held.error
  if (failed) return { error: failed.message }
  return { lists: lists.data, held: new Set(held.data.map((r) => r.list_id)) }
}

// The same, as a hook for a title page. It starts as soon as the page opens
// (and only for the owner), alongside the title's own loading.
export function useMemberships(type, code, enabled) {
  const changes = useListChanges()
  const [state, setState] = useState(null)
  const id = titleKey(type, code)
  useEffect(() => {
    if (!enabled) return undefined
    let current = true
    fetchMemberships(type, code).then((res) => current && setState({ id, ...res }))
    return () => {
      current = false
    }
  }, [type, code, id, enabled, changes])
  return state && state.id === id ? state : null
}

export const titleKey = (type, code) => `${type}:${code}`

// Every library title by key, from the Library's own movies and series
export function libraryLookup(movies, series) {
  const lookup = new Map()
  for (const m of movies) {
    lookup.set(titleKey('movie', m.movie_code), { ...m, type: 'movie', code: String(m.movie_code) })
  }
  for (const s of series) {
    lookup.set(titleKey('series', s.series_code), { ...s, type: 'series', code: String(s.series_code) })
  }
  return lookup
}

// The titles of one list, in order. A title that is no longer in the library
// is left out.
export function titlesOf(items, listId, lookup) {
  return items
    .filter((i) => i.list_id === listId)
    .map((i) => lookup.get(titleKey(i.media_type, i.code)))
    .filter(Boolean)
}

// The ways to view a list. Default is the saved order of the list.
export const LIST_SORTS = [
  { id: 'default', label: 'Default', short: 'Default' },
  { id: 'newest', label: 'Newest first', short: 'Newest' },
  { id: 'oldest', label: 'Oldest first', short: 'Oldest' },
  { id: 'az', label: 'A to Z', short: 'A to Z' },
]

// Only changes how a list is shown, never the saved order in the database.
// kind is 'all', 'movie' or 'series'. Titles with no year go last, and
// titles that tie are put in alphabetical order.
export function arrangeTitles(titles, kind, sort) {
  const kept = kind === 'all' ? titles : titles.filter((t) => t.type === kind)
  if (sort === 'default') return kept

  const byTitle = (a, b) => a.title.localeCompare(b.title)
  return [...kept].sort((a, b) => {
    if (sort === 'az') return byTitle(a, b)
    if (!a.year_released || !b.year_released) {
      return Number(!a.year_released) - Number(!b.year_released) || byTitle(a, b)
    }
    const gap = a.year_released - b.year_released
    return (sort === 'newest' ? -gap : gap) || byTitle(a, b)
  })
}

// A movie counts once finished. A series counts when every season that is out
// is finished (the Library calls that Finished or Caught Up), so a new season
// makes it unwatched again. Dropped titles do not count.
export const isWatched = (title) =>
  statusTone(title.watch_status, title.type === 'movie') === 'done'

// The first title in the list's own order still to be watched. Dropped ones
// are passed over until nothing else is left.
export function upNext(titles) {
  const left = titles.filter((t) => !isWatched(t))
  const title = left.find((t) => t.watch_status !== 'Dropped')
  if (title) return { title, dropped: false }
  return left.length ? { title: left[0], dropped: true } : null
}

export function progressOf(titles) {
  return { done: titles.filter(isWatched).length, total: titles.length }
}

export function progressText({ done, total }) {
  return total === 0 ? 'Empty' : `${done} of ${total} watched`
}

// Calls one of the list functions in the database
const call = (name, args) => callDatabase(name, args, CHANGED)

export const createList = (name) => call('create_list', { p_name: name })
export const renameList = (id, name) => call('rename_list', { p_list_id: id, p_name: name })
export const deleteList = (id) => call('delete_list', { p_list_id: id })
export const addToList = (id, type, code) =>
  call('add_to_list', { p_list_id: id, p_media_type: type, p_code: String(code) })
export const removeFromList = (id, type, code) =>
  call('remove_from_list', { p_list_id: id, p_media_type: type, p_code: String(code) })
export const moveInList = (id, type, code, position) =>
  call('move_in_list', {
    p_list_id: id,
    p_media_type: type,
    p_code: String(code),
    p_new_position: position,
  })

import { useEffect, useState } from 'react'
import Icon from './Icon'
import {
  addToList,
  createList,
  fetchMemberships,
  removeFromList,
  useListChanges,
} from './listsData'

// The heart and the "Lists" button on a title page (owner only).
// The lists are only loaded when a title page opens, not when the app starts.
export default function ListButtons({ type, code, title }) {
  const changes = useListChanges()
  const [state, setState] = useState(null) // { lists, held } once loaded
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let current = true
    fetchMemberships(type, code).then((res) => {
      if (!current) return
      if (res.error) setError(res.error)
      else setState(res)
    })
    return () => {
      current = false
    }
  }, [type, code, changes])

  if (!state) return error ? <p className="note note-error list-note">{error}</p> : null

  const favorites = state.lists.find((l) => l.is_favorites)
  const others = state.lists.filter((l) => !l.is_favorites)
  const loved = favorites && state.held.has(favorites.list_id)

  async function flip(list) {
    setBusy(true)
    setError(null)
    const change = state.held.has(list.list_id) ? removeFromList : addToList
    const res = await change(list.list_id, type, code)
    setBusy(false)
    if (res.error) setError(res.error)
  }

  async function makeList(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const made = await createList(name)
    if (made.error) {
      setBusy(false)
      setError(made.error)
      return
    }
    const res = await addToList(made.data, type, code)
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setName('')
    setAdding(false)
  }

  return (
    <>
      {favorites && (
        <button
          type="button"
          className={loved ? 'share-button heart-button heart-on' : 'share-button heart-button'}
          aria-label={loved ? `Remove ${title} from Favorites` : `Add ${title} to Favorites`}
          title="Favorites"
          aria-pressed={loved}
          disabled={busy}
          onClick={() => flip(favorites)}
        >
          <Icon name="heart" size={18} />
        </button>
      )}
      <button
        type="button"
        className="log-btn log-btn-quiet list-open"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Lists
      </button>
      {error && <p className="note note-error list-note">{error}</p>}
      {open && (
        <fieldset className="td-confirm list-panel">
          <legend>Add to a list</legend>
          {others.length === 0 && !adding && <p className="note">No lists yet.</p>}
          {others.map((l) => (
            <label key={l.list_id} className="share-option">
              <input
                type="checkbox"
                checked={state.held.has(l.list_id)}
                disabled={busy}
                onChange={() => flip(l)}
              />
              <span>{l.name}</span>
            </label>
          ))}
          {adding ? (
            <form className="list-form" onSubmit={makeList}>
              <input
                value={name}
                maxLength={60}
                placeholder="List name"
                aria-label="New list name"
                autoFocus
                onChange={(e) => setName(e.target.value)}
              />
              <button type="submit" className="log-btn" disabled={busy || !name.trim()}>
                Create
              </button>
            </form>
          ) : (
            <button type="button" className="read-more" onClick={() => setAdding(true)}>
              + New list
            </button>
          )}
        </fieldset>
      )}
    </>
  )
}

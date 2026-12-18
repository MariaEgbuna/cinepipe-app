import { useEffect, useMemo, useState } from 'react'
import { useOwner } from '../owner'
import Icon from '../Icon'
import Poster from '../Poster'
import TitleDetails from '../TitleDetails'
import { opensAsDialog } from '../detailsLayout'
import { statusTone } from '../format'
import {
  addToList,
  createList,
  deleteList,
  fetchLists,
  libraryLookup,
  progressOf,
  progressText,
  removeFromList,
  renameList,
  titleKey,
  titlesOf,
  useListChanges,
} from '../listsData'

// The Lists tab of the Library: every list, and one list opened.
// The lists load when this tab opens, not when the app starts.
export default function Lists({ movies, series }) {
  const changes = useListChanges()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    let current = true
    fetchLists().then((res) => {
      if (!current) return
      if (res.error) setError(res.error)
      else {
        setError(null)
        setData(res)
      }
    })
    return () => {
      current = false
    }
  }, [changes])

  const lookup = useMemo(() => libraryLookup(movies, series), [movies, series])

  if (error) return <p className="note note-error">{error}</p>
  if (!data) return <p className="note">Loading...</p>

  const list = data.lists.find((l) => l.list_id === openId)
  if (list) {
    return (
      <ListPage
        list={list}
        titles={titlesOf(data.items, list.list_id, lookup)}
        lookup={lookup}
        onBack={() => setOpenId(null)}
      />
    )
  }
  return <Overview data={data} lookup={lookup} onOpen={setOpenId} />
}

function Overview({ data, lookup, onOpen }) {
  const isOwner = useOwner()
  const [making, setMaking] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function make(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await createList(name)
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setName('')
    setMaking(false)
    onOpen(res.data)
  }

  return (
    <div className="lists">
      {isOwner &&
        (making ? (
          <form className="list-form" onSubmit={make}>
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
            <button type="button" className="log-btn log-btn-quiet" onClick={() => setMaking(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button type="button" className="log-btn log-btn-quiet new-list" onClick={() => setMaking(true)}>
            + New list
          </button>
        ))}
      {error && <p className="note note-error">{error}</p>}
      <ul className="list-cards">
        {data.lists.map((l) => {
          const titles = titlesOf(data.items, l.list_id, lookup)
          const progress = progressOf(titles)
          return (
            <li key={l.list_id}>
              <button type="button" className="list-card" onClick={() => onOpen(l.list_id)}>
                <span className="list-fan" aria-hidden="true">
                  {titles.slice(0, 4).map((t) => (
                    <span key={titleKey(t.type, t.code)} className="list-fan-poster">
                      <Poster path={t.poster_path} title={t.title} />
                    </span>
                  ))}
                </span>
                <span className="list-card-name">
                  {l.is_favorites && <Icon name="heart" size={16} />}
                  {l.name}
                </span>
                <span className="list-card-sub">{progressText(progress)}</span>
                <ProgressBar {...progress} />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ProgressBar({ done, total }) {
  return (
    <span className="list-bar" aria-hidden="true">
      <i style={{ width: total ? `${(done / total) * 100}%` : 0 }} />
    </span>
  )
}

function ListPage({ list, titles, lookup, onBack }) {
  const isOwner = useOwner()
  const [selected, setSelected] = useState(null) // 'type:code'
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState(null)
  const progress = progressOf(titles)
  const open = selected ? lookup.get(selected) : null
  const panel = open !== null && open !== undefined

  async function remove(t) {
    setError(null)
    const res = await removeFromList(list.list_id, t.type, t.code)
    if (res.error) setError(res.error)
  }

  return (
    <div className="list-page">
      <div className="list-head">
        <button type="button" className="list-back" onClick={onBack}>
          <Icon name="chevronLeft" size={16} /> Lists
        </button>
        <h2 className="list-title">
          {list.is_favorites && <Icon name="heart" size={20} />}
          {list.name}
        </h2>
        <p className="list-progress">{progressText(progress)}</p>
        <ProgressBar {...progress} />
        {isOwner && (
          <div className="list-tools">
            <button type="button" className="log-btn" onClick={() => setAdding(true)}>
              Add titles
            </button>
            <button
              type="button"
              className="log-btn log-btn-quiet"
              aria-pressed={editing}
              onClick={() => setEditing(!editing)}
            >
              {editing ? 'Done' : 'Edit'}
            </button>
          </div>
        )}
      </div>
      {isOwner && editing && !list.is_favorites && (
        <ManageList list={list} onDeleted={onBack} />
      )}
      {error && <p className="note note-error">{error}</p>}
      {titles.length === 0 && <p className="note">Nothing here yet.</p>}

      <div className={panel ? 'library-layout with-panel' : 'library-layout'}>
        <div className="library-main">
          <ul className="grid">
            {titles.map((t) => {
              const key = titleKey(t.type, t.code)
              const tone = statusTone(t.watch_status, t.type === 'movie')
              return (
                <li key={key} className="list-item">
                  <button
                    type="button"
                    className={key === selected ? 'tile selected' : 'tile'}
                    aria-haspopup={opensAsDialog(true) ? 'dialog' : undefined}
                    onClick={() => setSelected(key)}
                  >
                    <span className="tile-cover">
                      <Poster path={t.poster_path} title={t.title} />
                      <span className={`status-dot tone-${tone}`} />
                    </span>
                    <span className="tile-title">{t.title}</span>
                    <span className="tile-sub">
                      {[t.year_released, t.type === 'series' && 'Series'].filter(Boolean).join(' \u00b7 ')}
                    </span>
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="list-remove"
                      aria-label={`Remove ${t.title} from ${list.name}`}
                      onClick={() => remove(t)}
                    >
                      Remove
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
        {panel && (
          <TitleDetails
            key={selected}
            type={open.type}
            code={open.code}
            panel
            onClose={() => setSelected(null)}
          />
        )}
      </div>

      {adding && (
        <AddTitles
          list={list}
          lookup={lookup}
          inList={new Set(titles.map((t) => titleKey(t.type, t.code)))}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  )
}

// Rename and delete, for a list that is not Favorites
function ManageList({ list, onDeleted }) {
  const [name, setName] = useState(list.name)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function rename(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await renameList(list.list_id, name)
    setBusy(false)
    if (res.error) setError(res.error)
  }

  async function remove() {
    setBusy(true)
    setError(null)
    const res = await deleteList(list.list_id)
    setBusy(false)
    if (res.error) setError(res.error)
    else onDeleted()
  }

  return (
    <div className="td-confirm list-manage">
      <form className="list-form" onSubmit={rename}>
        <input
          value={name}
          maxLength={60}
          aria-label="List name"
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="submit"
          className="log-btn"
          disabled={busy || !name.trim() || name.trim() === list.name}
        >
          Rename
        </button>
      </form>
      {confirming ? (
        <>
          <p>Delete this list? The titles stay in your Library.</p>
          <div className="list-form">
            <button type="button" className="log-btn log-btn-danger" disabled={busy} onClick={remove}>
              Delete list
            </button>
            <button type="button" className="log-btn log-btn-quiet" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="log-delete" onClick={() => setConfirming(true)}>
          Delete list
        </button>
      )}
      {error && <p className="note note-error">{error}</p>}
    </div>
  )
}

// A bottom sheet to search the Library and add titles to the list
function AddTitles({ list, lookup, inList, onClose }) {
  const [text, setText] = useState('')
  const [error, setError] = useState(null)
  const query = text.trim().toLowerCase()

  const results = useMemo(() => {
    if (!query) return []
    return [...lookup.values()]
      .filter((t) => !inList.has(titleKey(t.type, t.code)))
      .filter((t) => t.title.toLowerCase().includes(query))
      .slice(0, 40)
  }, [lookup, inList, query])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function add(t) {
    setError(null)
    const res = await addToList(list.list_id, t.type, t.code)
    if (res.error) setError(res.error)
  }

  return (
    <>
      <div className="rw-shade" onClick={onClose} />
      <div className="rw-sheet" role="dialog" aria-label={`Add titles to ${list.name}`}>
        <p className="sheet-label">Add to {list.name}</p>
        <input
          className="list-search"
          type="search"
          value={text}
          placeholder="Search your Library"
          aria-label="Search your Library"
          autoFocus
          onChange={(e) => setText(e.target.value)}
        />
        {error && <p className="note note-error">{error}</p>}
        {query && results.length === 0 && <p className="note">Nothing found.</p>}
        <ul className="list-results">
          {results.map((t) => (
            <li key={titleKey(t.type, t.code)}>
              <button type="button" className="list-result" onClick={() => add(t)}>
                <span className="list-result-poster">
                  <Poster path={t.poster_path} title={t.title} />
                </span>
                <span className="list-result-text">
                  <strong>{t.title}</strong>
                  <em>
                    {[t.year_released, t.type === 'series' ? 'Series' : 'Movie'].filter(Boolean).join(' \u00b7 ')}
                  </em>
                </span>
                <Icon name="plus" size={18} />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="rw-done" onClick={onClose}>
          Done
        </button>
      </div>
    </>
  )
}

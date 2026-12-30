import { useEffect, useMemo, useRef, useState } from 'react'
import { useOwner } from '../owner'
import Icon from '../Icon'
import ListGrid from '../ListGrid'
import ListMenu from '../ListMenu'
import Pager from '../Pager'
import Poster from '../Poster'
import TitleDetails from '../TitleDetails'
import Toggle from '../Toggle'
import UpNext from '../UpNext'
import { usePages } from '../usePages'
import { statusLabel, statusTone } from '../format'
import { shareFailure } from '../shareImage'
import { showError, showToast } from '../logWatch'
import { useShare } from '../useShare'
import { shareList, TooLongError } from '../shareList'
import {
  addToList,
  arrangeTitles,
  createList,
  deleteList,
  fetchLists,
  isWatched,
  upNext,
  libraryLookup,
  moveInList,
  progressOf,
  progressText,
  LIST_SORTS,
  countText,
  removeFromList,
  renameList,
  titleKey,
  titlesOf,
  useListChanges,
} from '../listsData'
import { matchTitle } from '../searchMatch'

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
            <button
              type="button"
              className="log-btn log-btn-quiet"
              onClick={() => setMaking(false)}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="log-btn log-btn-quiet new-list"
            onClick={() => setMaking(true)}
          >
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
                {/* always five places, so every card is the same height */}
                <span className="list-strip" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, i) => {
                    const t = titles[i]
                    return t ? (
                      <Poster key={titleKey(t.type, t.code)} path={t.poster_path} title={t.title} />
                    ) : (
                      <span key={i} className="list-strip-blank" />
                    )
                  })}
                </span>
                <span className="list-card-line">
                  <span className="list-card-name">
                    {l.is_favorites && <Icon name="heart" size={16} />}
                    <span className="list-card-title">{l.name}</span>
                  </span>
                  <span className="list-card-sub">
                    {l.is_favorites ? (
                      // favorites are all watched, so only how many there are
                      progress.total ? (
                        `${progress.total} ${progress.total === 1 ? 'gem' : 'gems'}`
                      ) : (
                        'Empty'
                      )
                    ) : (
                      <>
                        {progress.total === 0 ? (
                          'Empty'
                        ) : progress.done === progress.total ? (
                          'All watched'
                        ) : (
                          <>
                            {progress.done} of {progress.total}
                            <span className="sr-only"> watched</span>
                          </>
                        )}
                      </>
                    )}
                  </span>
                </span>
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

// Two columns need room, the same as Rankings
const WIDE = '(min-width: 1000px)'
const PER_PAGE = 20

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  useEffect(() => {
    const query = window.matchMedia(WIDE)
    const update = () => setWide(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

// Grid or rows, remembered on this device
const VIEW_KEY = 'cinepipe-list-view'

function savedGrid() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid'
  } catch {
    return false
  }
}

// The sort is remembered too, for each list on its own
const sortKey = (id) => `cinepipe-list-sort-${id}`

function savedSort(id) {
  try {
    const saved = localStorage.getItem(sortKey(id))
    return LIST_SORTS.some((s) => s.id === saved) ? saved : 'default'
  } catch {
    return 'default'
  }
}

function ListPage({ list, titles, lookup, onBack }) {
  const isOwner = useOwner()
  const [selected, setSelected] = useState(null) // 'type:code'
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  // a picture that could not be made says why in the same place as other errors
  const { sharing, note: shareError, setNote: setShareError, share } = useShare()
  const [error, setError] = useState(null)
  // the new order while a move is being saved, so the list does not jump back
  const [order, setOrder] = useState(null)
  // How the list is shown. The type filter is for Favorites only.
  const [kind, setKind] = useState('all') // 'all', 'movie' or 'series'
  const [sort, setSort] = useState(() => savedSort(list.list_id))
  const [grid, setGrid] = useState(savedGrid)
  const [hideWatched, setHideWatched] = useState(false)
  const progress = progressOf(titles)
  const open = selected ? lookup.get(selected) : null

  const keys = titles.map((t) => titleKey(t.type, t.code))
  const usable = order && order.length === keys.length && order.every((k) => keys.includes(k))
  const shown = usable ? order.map((k) => lookup.get(k)) : titles

  // On a wide screen a list reads like a double page: the left column down,
  // then the right, ten rows each, with pages. Arranging is one column.
  const editingNow = isOwner && editing
  const twoUp = useWide() && !editingNow
  // The filter and sort change what is shown, not the saved order
  const kindNow = list.is_favorites ? kind : 'all'
  // editing shows every title, so moving one always makes sense
  const hiding = hideWatched && !editingNow
  const sorted = arrangeTitles(shown, kindNow, sort)
  const arranged = hiding ? sorted.filter((t) => !isWatched(t)) : sorted
  const isDefault = kindNow === 'all' && sort === 'default'
  const gridNow = grid && !editingNow
  const next = isOwner && !editingNow && !list.is_favorites ? upNext(shown) : null
  const pages = usePages(
    arranged,
    `${list.list_id}|${twoUp}|${kindNow}|${sort}|${hiding}`,
    twoUp ? PER_PAGE : Math.max(arranged.length, 1),
  )

  // with watched titles hidden, the rest keep their place numbers in the list
  const numberOf = (t, i) =>
    hiding && isDefault ? shown.indexOf(t) + 1 : (gridNow ? 0 : pages.start) + i + 1

  function changeSort(next) {
    setSort(next)
    try {
      localStorage.setItem(sortKey(list.list_id), next)
    } catch {
      // storage can be blocked
    }
  }

  function toggleGrid() {
    setGrid(!grid)
    try {
      localStorage.setItem(VIEW_KEY, grid ? 'rows' : 'grid')
    } catch {
      // storage can be blocked
    }
  }

  const actions = [
    { label: grid ? 'Row view' : 'Grid view', icon: grid ? 'sort' : 'grid', onClick: toggleGrid },
    // nothing is left to watch in Favorites
    ...(list.is_favorites
      ? []
      : [
          {
            label: hideWatched ? 'Show watched' : 'Hide watched',
            icon: 'check',
            onClick: () => setHideWatched(!hideWatched),
          },
        ]),
    ...(isOwner
      ? [
          {
            label: 'Edit list',
            icon: 'pencil',
            onClick: () => {
              setEditing(true)
              setOrder(null)
            },
          },
          {
            label: 'Share as pictures',
            icon: 'share',
            disabled: sharing || sorted.length === 0,
            onClick: shareAsPictures,
          },
        ]
      : []),
  ]

  async function remove(t) {
    setError(null)
    setShareError('')
    setOrder(null)
    const place = shown.indexOf(t) + 1
    const res = await removeFromList(list.list_id, t.type, t.code)
    if (res.error) setError(res.error)
    else
      showToast(`Removed ${t.title}.`, {
        label: 'Undo',
        run: () => putBack(t, place),
      })
  }

  // Adding puts a title at the end, so it is then moved back to where it was
  async function putBack(t, place) {
    setOrder(null)
    let res = await addToList(list.list_id, t.type, t.code)
    if (!res.error) res = await moveInList(list.list_id, t.type, t.code, place)
    if (res.error) showError(`${t.title} was not put back. ${res.error}`)
  }

  // Move the title at index from to index to (both start at 0)
  async function move(from, to) {
    if (to < 0 || to >= shown.length || to === from) return
    setError(null)
    setShareError('')
    const next = [...shown]
    const [title] = next.splice(from, 1)
    next.splice(to, 0, title)
    setOrder(next.map((t) => titleKey(t.type, t.code)))
    const res = await moveInList(list.list_id, title.type, title.code, to + 1)
    if (res.error) {
      setError(res.error)
      setOrder(null)
    }
  }

  // The picture of the list, in the order and type on screen. Hide watched is
  // left out on purpose, so the picture keeps its watched count. Favorites has
  // no count. It loads when this is tapped.
  function shareAsPictures() {
    setError(null)
    share(() => shareList({ name: list.name, titles: sorted, favorites: list.is_favorites }), {
      saved: '',
      explain: (e) =>
        e instanceof TooLongError
          ? 'This list is too long for one set of pictures. Try a bigger size.'
          : shareFailure(e),
    })
  }

  return (
    <div className="list-page">
      <div className="list-head">
        <div className="list-banner" aria-hidden="true">
          {shown.slice(0, 5).map((t) => (
            <Poster key={titleKey(t.type, t.code)} path={t.poster_path} title="" />
          ))}
        </div>
        <div className="list-toprow">
          <button type="button" className="list-back" data-back onClick={onBack}>
            <Icon name="chevronLeft" size={16} /> Lists
          </button>
          {editingNow ? (
            <button
              type="button"
              className="list-edit is-on"
              onClick={() => {
                setEditing(false)
                setOrder(null)
              }}
            >
              <Icon name="check" size={18} />
              <span>Done</span>
            </button>
          ) : (
            <ListMenu actions={actions} sort={sort} onSort={changeSort} />
          )}
        </div>
        <div className="list-headrow">
          <div className="list-headtext">
            <h2 className="list-title">
              {list.is_favorites && <Icon name="heart" size={20} />}
              {list.name}
            </h2>
            <p className="list-progress">
              {list.is_favorites ? countText(titles) : progressText(progress)}
            </p>
          </div>
          {isOwner && (
            <div className="list-tools">
              <button type="button" className="list-add" onClick={() => setAdding(true)}>
                <Icon name="plus" size={18} />
                Add
              </button>
            </div>
          )}
        </div>
        {!list.is_favorites && <ProgressBar {...progress} />}
        {list.is_favorites && (
          <div className="list-filter-row">
            <Toggle
              view={kind}
              onChange={setKind}
              segmented
              options={[
                { id: 'all', label: 'All' },
                { id: 'movie', label: 'Movies' },
                { id: 'series', label: 'Series' },
              ]}
            />
          </div>
        )}
      </div>
      {(error || shareError) && <p className="note note-error">{error || shareError}</p>}
      {shown.length === 0 && <p className="note">Nothing here yet.</p>}
      {next && (
        <UpNext {...next} onOpen={() => setSelected(titleKey(next.title.type, next.title.code))} />
      )}
      {shown.length > 0 && arranged.length === 0 && (
        <p className="note">
          {hiding && sorted.length > 0
            ? 'Everything here is watched.'
            : `No ${kindNow === 'movie' ? 'movies' : 'series'} in this list.`}
        </p>
      )}
      {isOwner && editing && isDefault && shown.length > 1 && (
        <p className="note list-hint">Drag a row by its handle, or use the arrows.</p>
      )}

      {gridNow ? (
        <ListGrid titles={arranged} numberOf={numberOf} onSelect={setSelected} />
      ) : (
      <Rows
        numberOf={numberOf}
        titles={pages.pageItems}
        twoUp={twoUp}
        fill={pages.total > 1}
        editing={editingNow}
        canMove={editingNow && isDefault}
        selected={selected}
        onSelect={setSelected}
        onMove={move}
        onRemove={remove}
        listName={list.name}
      />
      )}
      {twoUp && !gridNow && <Pager {...pages} stay />}
      {open && (
        <TitleDetails
          key={selected}
          type={open.type}
          code={open.code}
          onClose={() => setSelected(null)}
        />
      )}

      {isOwner && editing && !list.is_favorites && <ManageList list={list} onDeleted={onBack} />}

      {adding && (
        <AddTitles
          list={list}
          lookup={lookup}
          inList={new Set(keys)}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  )
}

// The titles of a list, one row each. In edit mode a row has Remove, and,
// when the list is in its saved order, a handle to drag by and up and down
// arrows (canMove).
function Rows({
  titles,
  numberOf,
  twoUp,
  fill,
  editing,
  canMove,
  selected,
  onSelect,
  onMove,
  onRemove,
  listName,
}) {
  const rows = useRef(null)
  const [drag, setDrag] = useState(null) // { from, to, dy } while dragging
  const live = useRef(null)

  // Dragging works from the handle only, so scrolling never moves a row
  function start(e, index) {
    if (e.button > 0) return
    const items = [...rows.current.children]
    const tops = items.map((li) => li.getBoundingClientRect().top)
    const step = items.length > 1 ? tops[1] - tops[0] : items[0].offsetHeight
    live.current = {
      index,
      step,
      count: items.length,
      startY: e.clientY,
      startScroll: window.scrollY,
      y: e.clientY,
      last: '',
      frame: 0,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ from: index, to: index, dy: 0, step })
    live.current.frame = requestAnimationFrame(follow)
  }

  // Each frame: scroll if the finger is near an edge, then place the row
  function follow() {
    const d = live.current
    if (!d) return
    if (d.y < 90) window.scrollBy(0, -14)
    else if (d.y > window.innerHeight - 90) window.scrollBy(0, 14)
    const raw = d.y - d.startY + (window.scrollY - d.startScroll)
    const dy = Math.max(-d.index * d.step, Math.min((d.count - 1 - d.index) * d.step, raw))
    const to = Math.max(0, Math.min(d.count - 1, Math.round(d.index + dy / d.step)))
    const sig = `${to}:${Math.round(dy)}`
    if (sig !== d.last) {
      d.last = sig
      setDrag({ from: d.index, to, dy, step: d.step })
    }
    d.frame = requestAnimationFrame(follow)
  }

  function track(e) {
    if (live.current) live.current.y = e.clientY
  }

  function finish(commit) {
    const d = live.current
    if (!d) return
    cancelAnimationFrame(d.frame)
    live.current = null
    const to = drag ? drag.to : d.index
    setDrag(null)
    if (commit && to !== d.index) onMove(d.index, to)
  }

  useEffect(() => () => live.current && cancelAnimationFrame(live.current.frame), [])

  function shift(i) {
    if (!drag || i === drag.from) return undefined
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -drag.step
    if (drag.from > drag.to && i >= drag.to && i < drag.from) return drag.step
    return 0
  }

  return (
    <ol
      className={twoUp ? (fill ? 'list-rows two-up fill' : 'list-rows two-up') : 'list-rows'}
      ref={rows}
      style={
        twoUp ? { gridTemplateRows: `repeat(${Math.ceil(titles.length / 2)}, auto)` } : undefined
      }
    >
      {titles.map((t, i) => {
        const key = titleKey(t.type, t.code)
        const isMovie = t.type === 'movie'
        const tone = statusTone(t.watch_status, isMovie)
        const dragging = drag && drag.from === i
        const offset = dragging ? drag.dy : shift(i)
        return (
          <li
            key={key}
            className={dragging ? 'list-row is-dragging' : 'list-row'}
            style={offset ? { transform: `translateY(${offset}px)` } : undefined}
          >
            {canMove && (
              <button
                type="button"
                className="list-handle"
                aria-label={`Move ${t.title}. Drag, or use the up and down arrow keys.`}
                onPointerDown={(e) => start(e, i)}
                onPointerMove={track}
                onPointerUp={() => finish(true)}
                onPointerCancel={() => finish(false)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    onMove(i, i - 1)
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    onMove(i, i + 1)
                  }
                }}
              >
                <Icon name="grip" size={20} />
              </button>
            )}
            <span className="list-pos">{numberOf(t, i)}</span>
            <button
              type="button"
              className={key === selected ? 'list-row-main selected' : 'list-row-main'}
              onClick={() => onSelect(key)}
            >
              <span className="list-row-poster">
                <Poster path={t.poster_path} title={t.title} />
              </span>
              <span className="list-row-text">
                <strong>{t.title}</strong>
                <em>
                  {(editing
                    ? // a narrow phone has room for one short thing here
                      [isMovie ? t.year_released : 'Series']
                    : [
                        t.year_released,
                        isMovie ? 'Movie' : 'Series',
                        // the dot is enough for finished and not started
                        ['Finished', 'Not Started', 'Unwatched'].includes(
                          statusLabel(t.watch_status, isMovie),
                        )
                          ? null
                          : statusLabel(t.watch_status, isMovie),
                      ]
                  )
                    .filter(Boolean)
                    .join(' \u00b7 ')}
                </em>
              </span>
              {!editing && (
                <>
                  <i className={`status-dot tone-${tone}`} aria-hidden="true" />
                  <span className="sr-only">{statusLabel(t.watch_status, isMovie)}</span>
                </>
              )}
            </button>
            {editing && (
              <span className="list-row-edit">
                {canMove && (
                  <>
                    <button
                      type="button"
                      className="list-arrow"
                      aria-label={`Move ${t.title} up`}
                      disabled={i === 0}
                      onClick={() => onMove(i, i - 1)}
                    >
                      <Icon name="chevronUp" size={18} />
                    </button>
                    <button
                      type="button"
                      className="list-arrow"
                      aria-label={`Move ${t.title} down`}
                      disabled={i === titles.length - 1}
                      onClick={() => onMove(i, i + 1)}
                    >
                      <Icon name="chevronDown" size={18} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="list-remove"
                  aria-label={`Remove ${t.title} from ${listName}`}
                  onClick={() => onRemove(t)}
                >
                  Remove
                </button>
              </span>
            )}
          </li>
        )
      })}
    </ol>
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
          <p>Delete this list? Everything stays in your Library.</p>
          <div className="list-form">
            <button
              type="button"
              className="log-btn log-btn-danger"
              disabled={busy}
              onClick={remove}
            >
              Delete list
            </button>
            <button
              type="button"
              className="log-btn log-btn-quiet"
              onClick={() => setConfirming(false)}
            >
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
  const query = text.trim()

  const results = useMemo(() => {
    if (!query) return []
    return [...lookup.values()]
      .filter((t) => !inList.has(titleKey(t.type, t.code)))
      .filter((t) => matchTitle(t.title, query) >= 0)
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
      <div className="rw-shade" data-back onClick={onClose} />
      <div className="rw-sheet" role="dialog" aria-label={`Add to ${list.name}`}>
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
                    {[t.year_released, t.type === 'series' ? 'Series' : 'Movie']
                      .filter(Boolean)
                      .join(' \u00b7 ')}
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

import { useEffect, useRef, useState } from 'react'
import Toggle from './Toggle'
import Poster from './Poster'
import Icon from './Icon'
import TitleDetails from './TitleDetails'
import TmdbCredit from './TmdbCredit'
import { formatRuntime } from './format'
import { libraryChanged, showError, showToast, useWatchChanges } from './logWatch'
import { addToLibrary, loadOwned, searchTmdb, tmdbDetails } from './addTitle'
import './AddPage.css'

const TYPES = [
  { id: 'movie', label: 'Movie' },
  { id: 'series', label: 'Series' },
]

const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// An error with a button to try the same thing again
function Problem({ text, onRetry }) {
  return (
    <div className="add-problem" role="alert">
      <p className="note note-error">{text}</p>
      <button type="button" className="log-btn log-btn-quiet" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

// The second step: what TMDB says about your pick, one question, and Save
function Confirm({ type, pick, info, saving, saveError, onRetry, onSave }) {
  const isMovie = type === 'movie'
  const [seen, setSeen] = useState(false)
  const [before, setBefore] = useState(0)
  const d = info.details

  if (info.loading) return <p className="note">Loading {pick.title}...</p>
  if (info.error) return <Problem text={info.error} onRetry={onRetry} />

  const lines = isMovie
    ? [
        [d.year, formatRuntime(d.runtime)].filter(Boolean).join(' · '),
        d.genres.join(', '),
        `Director: ${d.extra_info}`,
      ]
    : [
        [d.year, d.status].filter(Boolean).join(' · '),
        `${many(d.seasons, 'season')}, ${many(d.episodes, 'episode')}`,
        d.extra_info,
        d.genres.join(', '),
      ]

  return (
    <>
      <div className="add-head">
        <Poster path={d.poster_path} title={d.title} className="add-poster" />
        <div>
          <h2 className="add-title">{d.title}</h2>
          {lines.filter(Boolean).map((line) => (
            <p key={line} className="add-line">
              {line}
            </p>
          ))}
        </div>
      </div>
      {d.overview && <p className="add-overview">{d.overview}</p>}

      {!d.year ? (
        <p className="note">
          TMDB has no release year for this one, so it cannot be added yet.
        </p>
      ) : (
        <>
          <fieldset className="add-question" disabled={saving}>
            <legend>{isMovie ? 'Seen it before?' : 'Seasons watched before logging'}</legend>
            {isMovie ? (
              <div className="add-choices">
                {[
                  [false, 'No, it’s new'],
                  [true, 'Yes'],
                ].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    className={seen === value ? 'log-btn' : 'log-btn log-btn-quiet'}
                    aria-pressed={seen === value}
                    onClick={() => setSeen(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="add-stepper">
                <button
                  type="button"
                  aria-label="One season less"
                  disabled={before === 0}
                  onClick={() => setBefore(before - 1)}
                >
                  {'−'}
                </button>
                <output aria-live="polite">{before}</output>
                <button
                  type="button"
                  aria-label="One season more"
                  disabled={before >= d.seasons}
                  onClick={() => setBefore(before + 1)}
                >
                  +
                </button>
              </div>
            )}
          </fieldset>

          {saveError && (
            <p className="note note-error" role="alert">
              {saveError}
            </p>
          )}
          <button
            type="button"
            className="log-btn add-save"
            disabled={saving}
            onClick={() => onSave(isMovie ? { seen } : { seasons_before: before })}
          >
            {saving ? 'Saving...' : 'Save to library'}
          </button>
        </>
      )}
    </>
  )
}

// The page behind the + button. It has two steps: search TMDB, then confirm.
// Each step is one history entry (state.add is 1 or 2), so the phone's back
// button works. After a save the new title's details open.
// query and type are given when a library search sends you here
export default function AddPage({ onClose, query: startQuery = '', type: startType = 'movie' }) {
  const [step, setStep] = useState('search')
  const [type, setType] = useState(startType)
  const [text, setText] = useState(startQuery)
  const [results, setResults] = useState({ status: startQuery ? 'loading' : 'idle' })
  const [owned, setOwned] = useState({ movie: new Map(), series: new Map() })
  const [pick, setPick] = useState(null)
  const [info, setInfo] = useState({ loading: true })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [open, setOpen] = useState(null)
  const changes = useWatchChanges()
  const page = useRef(null)
  const input = useRef(null)
  const latestSearch = useRef(0) // an older, slower reply must not win
  const latestInfo = useRef(0)
  const picked = useRef(null) // the pick on screen now
  const toOpen = useRef(null) // details to show once we are back on results
  const current = useRef('search') // the step, for replies that arrive late
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // run the search you arrived with
  useEffect(() => {
    if (!startQuery) return
    const ticket = ++latestSearch.current
    searchTmdb(startType, startQuery).then(({ data, error }) => {
      if (ticket !== latestSearch.current) return
      setResults(
        error
          ? { status: 'error', error, query: startQuery }
          : { status: 'done', rows: data.results, query: startQuery },
      )
    })
  }, [startQuery, startType])

  // what you have already, loaded again after something is added
  useEffect(() => {
    let cancelled = false
    loadOwned().then((list) => {
      if (!cancelled) setOwned((old) => (list.error ? { ...old, error: list.error } : list))
    })
    return () => {
      cancelled = true
    }
  }, [changes])

  // back and forward move between the two steps. Back from the first closes.
  useEffect(() => {
    function onPop() {
      // still on a title page opened from here
      if (window.history.state?.details) return
      const at = window.history.state?.add
      if (!at) {
        onClose()
        return
      }
      current.current = at === 2 ? 'confirm' : 'search'
      setStep(current.current)
      if (at === 1 && toOpen.current) {
        setOpen(toOpen.current)
        toOpen.current = null
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  useEffect(() => {
    if (page.current) page.current.scrollTop = 0
  }, [step])

  async function search(kind, words) {
    const query = words.trim()
    if (!query) return
    const ticket = ++latestSearch.current
    setResults({ status: 'loading' })
    const { data, error } = await searchTmdb(kind, query)
    if (ticket !== latestSearch.current) return
    setResults(
      error
        ? { status: 'error', error, query }
        : { status: 'done', rows: data.results, query },
    )
  }

  function changeType(next) {
    if (next === type) return
    setType(next)
    search(next, text)
  }

  async function loadInfo(kind, row) {
    const ticket = ++latestInfo.current
    setInfo({ loading: true })
    const { data, error } = await tmdbDetails(kind, row.tmdb_id)
    if (ticket !== latestInfo.current) return
    setInfo(error ? { error } : { details: data.details })
  }

  function choose(row) {
    input.current?.blur()
    picked.current = row
    setPick(row)
    setSaveError(null)
    current.current = 'confirm'
    setStep('confirm')
    window.history.pushState({ ...window.history.state, add: 2 }, '')
    loadInfo(type, row)
  }

  async function save(answer) {
    const kind = type
    const row = pick
    setSaving(true)
    setSaveError(null)
    const { data, error } = await addToLibrary(kind, row.tmdb_id, answer)
    if (alive.current) setSaving(false)

    // still looking at the title that was being saved?
    const here = alive.current && current.current === 'confirm' && picked.current === row

    if (error) {
      // trying again is safe: the same title is never added twice
      if (here) setSaveError(error)
      else showError(`${row.title} was not saved. ${error}`)
      return
    }
    showToast(data.added ? `${data.title} is in your library.` : 'You already have this one.')
    libraryChanged()
    if (here) {
      toOpen.current = { type: kind, code: data.code }
      window.history.back()
    }
  }

  const isMovie = type === 'movie'
  const mine = owned[type]

  return (
    <div className="search-page add-page" ref={page}>
      <div className="search-inner">
        <div hidden={step !== 'search'}>
          <div className="add-top">
            <button
              type="button"
              className="search-back"
              aria-label="Back"
              onClick={() => window.history.back()}
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <h1>Add to library</h1>
          </div>
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault()
              input.current?.blur()
              search(type, text)
            }}
          >
            <input
              ref={input}
              className="search"
              type="search"
              enterKeyHint="search"
              aria-label="Search TMDB"
              placeholder="Search TMDB"
              maxLength={100}
              autoFocus={!startQuery}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="search-go" aria-label="Search">
              <Icon name="search" size={18} />
            </button>
          </form>
          <Toggle view={type} onChange={changeType} options={TYPES} />

          {owned.error && (
            <p className="note note-error">
              Could not check what you already have: {owned.error}
            </p>
          )}
          {results.status === 'idle' && (
            <p className="note">Type the name of a movie or series, then press search.</p>
          )}
          {results.status === 'loading' && <p className="note">Searching...</p>}
          {results.status === 'error' && (
            <Problem text={results.error} onRetry={() => search(type, results.query)} />
          )}
          {results.status === 'done' && results.rows.length === 0 && (
            <p className="note">
              No {isMovie ? 'movies' : 'series'} found for &quot;{results.query}&quot;.
            </p>
          )}
          {results.status === 'done' && results.rows.length > 0 && (
            <ul className="add-list">
              {results.rows.map((row, index) => {
                const code = mine.get(row.tmdb_id)
                return (
                  <li key={row.tmdb_id} className="add-row">
                    <Poster path={row.poster_path} title={row.title} />
                    <span className="add-text">
                      <span className="add-name">{row.title}</span>
                      <span className="add-year">{row.year ?? 'Year unknown'}</span>
                    </span>
                    {code ? (
                      <button
                        type="button"
                        className="add-owned"
                        aria-label={`${row.title} is in your library. Open it`}
                        onClick={() => setOpen({ type, code })}
                      >
                        In library
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={index === 0 ? 'log-btn' : 'log-btn log-btn-quiet'}
                        aria-label={`Add ${row.title}`}
                        onClick={() => choose(row)}
                      >
                        Add
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <TmdbCredit />
        </div>

        {step === 'confirm' && pick && (
          <>
            <button type="button" className="add-back" onClick={() => window.history.back()}>
              <Icon name="chevronLeft" size={18} /> Back to results
            </button>
            <Confirm
              key={pick.tmdb_id}
              type={type}
              pick={pick}
              info={info}
              saving={saving}
              saveError={saveError}
              onRetry={() => loadInfo(type, pick)}
              onSave={save}
            />
          </>
        )}
      </div>

      {open && (
        <TitleDetails
          key={`${open.type}-${open.code}`}
          type={open.type}
          code={open.code}
          over
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

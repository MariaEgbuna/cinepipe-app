import { useEffect, useMemo, useRef, useState } from 'react'
import Toggle from './Toggle'
import Poster, { PosterButton } from './Poster'
import TitleDetails from './TitleDetails'
import { statusLabel } from './format'
import { useWatchChanges } from './logWatch'
import { useOwner } from './owner'
import Icon from './Icon'
import { matchTitle } from './searchMatch'
import { addSearch, clearSearches, getOpened, getSearches, removeSearch } from './recent'
import { fetchLibrary } from './fetchAll'

// Titles that start with the words come first, then titles that contain them.
// Each group is A to Z.
function find(items, query) {
  const starts = []
  const contains = []
  for (const item of items) {
    const at = matchTitle(item.title, query)
    if (at === 0) starts.push(item)
    else if (at === 1) contains.push(item)
  }
  const byTitle = (a, b) => a.title.localeCompare(b.title)
  return [...starts.sort(byTitle), ...contains.sort(byTitle)]
}

// Results show as you type from this many letters. Pressing search works
// from one.
const LIVE_FROM = 2

// The full search page, opened from the search icon. It shows what you did
// before until you type, then the results. It is one history entry
// (state.search), so the phone's back button closes it.
export default function SearchPage({ onClose, onAdd }) {
  const isOwner = useOwner()
  const [text, setText] = useState('')
  // the last words you pressed search on
  const [sent, setSent] = useState('')
  const [picked, setPicked] = useState(null)
  const [recent, setRecent] = useState(getSearches)
  const [opened, setOpened] = useState(getOpened)
  const [open, setOpen] = useState(null)
  const [data, setData] = useState({ loading: true, movies: [], series: [] })
  const input = useRef(null)
  const changes = useWatchChanges()

  // every movie and series, whichever screen the search was opened from.
  // Loaded again after a change, so a removed title leaves the list.
  useEffect(() => {
    async function load() {
      const columns = isOwner
        ? 'title, year_released, watch_status, poster_path'
        : 'title, year_released, poster_path'
      const [m, s] = await Promise.all([
        fetchLibrary(isOwner ? 'library_movies' : 'guest_movies', `movie_code, ${columns}`),
        fetchLibrary(isOwner ? 'library_series' : 'guest_series', `series_code, ${columns}`),
      ])
      setData({
        loading: false,
        error: (m.error || s.error)?.message,
        movies: (m.data ?? []).map((i) => ({ ...i, code: i.movie_code })),
        series: (s.data ?? []).map((i) => ({ ...i, code: i.series_code })),
      })
    }
    load()
  }, [changes, isOwner])

  // going back past the search step closes the page
  useEffect(() => {
    function onPop() {
      // still on a title page opened from here
      if (window.history.state?.details) return
      if (!window.history.state?.search) onClose()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  const words = text.trim()
  const query = words.length >= LIVE_FROM || words === sent ? words : ''

  // other words start again on whichever tab has matches
  function type(next) {
    setText(next)
    setPicked(null)
  }

  // pressing search, or tapping a recent one
  function run(next) {
    const q = next.trim()
    if (!q) return
    input.current?.blur()
    type(q)
    setSent(q)
    setRecent(addSearch(q))
  }

  const found = useMemo(
    () =>
      query
        ? { movies: find(data.movies, query), series: find(data.series, query) }
        : { movies: [], series: [] },
    [data, query],
  )
  const view =
    picked ?? (found.movies.length || !found.series.length ? 'movies' : 'series')
  const isMovie = view === 'movies'
  const rows = found[view]
  // the Add page, with these words already searched
  const lookUp = () => onAdd({ query, type: isMovie ? 'movie' : 'series' })

  return (
    <div className="search-page">
      <div className="search-inner">
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault()
            run(text)
          }}
        >
          <button
            type="button"
            className="search-back"
            aria-label="Back"
            onClick={() => window.history.back()}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <input
            ref={input}
            className="search"
            type="search"
            enterKeyHint="search"
            aria-label="Search movies and series"
            placeholder="Search movies and series"
            autoFocus
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          <button type="submit" className="search-go" aria-label="Search">
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="6" />
              <path d="M20 20l-4-4" />
            </svg>
          </button>
        </form>

        {!query && (
          <>
            {recent.length > 0 && (
              <section className="search-block">
                <div className="search-block-head">
                  <h2>Recent searches</h2>
                  <button type="button" onClick={() => setRecent(clearSearches())}>
                    Clear
                  </button>
                </div>
                <ul className="recent-list">
                  {recent.map((q) => (
                    <li key={q}>
                      <button type="button" className="recent-text" onClick={() => run(q)}>
                        {q}
                      </button>
                      <button
                        type="button"
                        className="recent-remove"
                        aria-label={`Remove ${q}`}
                        onClick={() => setRecent(removeSearch(q))}
                      >
                        {'×'}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {opened.length > 0 && (
              <section className="search-block">
                <div className="search-block-head">
                  <h2>Recently opened</h2>
                </div>
                <div className="opened-list">
                  {opened.map((t) => (
                    <PosterButton
                      key={`${t.type}-${t.code}`}
                      path={t.poster_path}
                      title={t.title}
                      onClick={() => setOpen({ type: t.type, code: t.code })}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {query && (
          <div className="search-results">
            {data.loading && <p className="note">Loading...</p>}
            {data.error && <p className="note">{data.error}</p>}
            {!data.loading && !data.error && (
              <>
                <Toggle
                  view={view}
                  onChange={setPicked}
                  movies={found.movies.length}
                  series={found.series.length}
                  segmented
                />
                {rows.length === 0 ? (
                  <p className="note">
                    {found.movies.length + found.series.length === 0
                      ? `Nothing matches "${query}".`
                      : `No ${view} match "${query}".`}
                  </p>
                ) : (
                  <ul className="result-list">
                    {rows.map((i) => (
                      <li key={i.code}>
                        <button
                          type="button"
                          className="result-row"
                          onClick={() => {
                            // a search that led somewhere is worth keeping
                            setRecent(addSearch(query))
                            setOpen({ type: isMovie ? 'movie' : 'series', code: i.code })
                          }}
                        >
                          <Poster path={i.poster_path} title={i.title} />
                          <span className="result-text">
                            <span className="result-title">{i.title}</span>
                            <span className="result-meta">
                              {[i.year_released, isOwner && statusLabel(i.watch_status, isMovie)]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {isOwner && (
                  <div className="search-add">
                    {rows.length === 0 ? (
                      <button type="button" className="log-btn" onClick={lookUp}>
                        <Icon name="plus" size={18} /> Look it up on TMDB
                      </button>
                    ) : (
                      <button type="button" className="search-add-link" onClick={lookUp}>
                        Not here? Look it up on TMDB
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {open && (
        <TitleDetails
          key={`${open.type}-${open.code}`}
          type={open.type}
          code={open.code}
          over
          onClose={() => {
            setOpen(null)
            setOpened(getOpened())
          }}
        />
      )}
    </div>
  )
}

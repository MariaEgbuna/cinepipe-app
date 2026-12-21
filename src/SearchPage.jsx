import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import Toggle from './Toggle'
import Poster, { PosterButton } from './Poster'
import TitleDetails from './TitleDetails'
import { statusLabel } from './format'
import { useWatchChanges } from './logWatch'
import { useOwner } from './owner'
import Icon from './Icon'
import { matchTitle } from './searchMatch'
import { addSearch, clearSearches, getOpened, getSearches, removeSearch } from './recent'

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

// The full search page, opened from the search icon. It has two steps: the
// search box with what you did before, then the results. Each step is one
// history entry (state.search is 1 or 2), so the phone's back button works.
export default function SearchPage({ onClose, onAdd }) {
  const isOwner = useOwner()
  const [stage, setStage] = useState('search')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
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
      const columns = 'title, year_released, watch_status, poster_path'
      const [m, s] = await Promise.all([
        supabase.from('library_movies').select(`movie_code, ${columns}`),
        supabase.from('library_series').select(`series_code, ${columns}`),
      ])
      setData({
        loading: false,
        error: (m.error || s.error)?.message,
        movies: (m.data ?? []).map((i) => ({ ...i, code: i.movie_code })),
        series: (s.data ?? []).map((i) => ({ ...i, code: i.series_code })),
      })
    }
    load()
  }, [changes])

  // back and forward move between the two steps. Back from the first closes.
  useEffect(() => {
    function onPop() {
      // still on a title page opened from here
      if (window.history.state?.details) return
      const step = window.history.state?.search
      if (!step) onClose()
      else setStage(step === 2 ? 'results' : 'search')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  function run(words) {
    const q = words.trim()
    if (!q) return
    input.current?.blur()
    setText(q)
    setQuery(q)
    setPicked(null)
    setRecent(addSearch(q))
    if (stage === 'search') {
      window.history.pushState({ search: 2 }, '')
      setStage('results')
    }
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
            onChange={(e) => setText(e.target.value)}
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

        {stage === 'search' && (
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

        {stage === 'results' && (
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
                          onClick={() =>
                            setOpen({ type: isMovie ? 'movie' : 'series', code: i.code })
                          }
                        >
                          <Poster path={i.poster_path} title={i.title} />
                          <span className="result-text">
                            <span className="result-title">{i.title}</span>
                            <span className="result-meta">
                              {[i.year_released, statusLabel(i.watch_status, isMovie)]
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

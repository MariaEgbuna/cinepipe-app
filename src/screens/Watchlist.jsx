import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useWatchChanges } from '../logWatch'
import Poster from '../Poster'
import Toggle from '../Toggle'
import Pager from '../Pager'
import { usePages } from '../usePages'
import TitleDetails from '../TitleDetails'
import DailyPick from '../DailyPick'

const GROUPS = [
  { id: 'Not Started', label: 'Not started' },
  { id: 'Pending', label: 'Catch up' },
]

// Things you haven't started: movies marked Pending, and series marked
// Not Started. "Catch up" are series you're partway through.
export default function Watchlist({ active }) {
  const [view, setView] = useState('movies')
  const [group, setGroup] = useState('Not Started')
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // the title whose details are open: { type, code }
  const [open, setOpen] = useState(null)
  const [visited, setVisited] = useState(active)
  const changes = useWatchChanges()
  const [choosing, setChoosing] = useState(false)

  if (active && !visited) setVisited(true)

  useEffect(() => {
    if (!visited) return
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [moviesRes, seriesRes] = await Promise.all([
        supabase
          .from('library_movies')
          .select('movie_code, title, year_released, poster_path')
          .eq('watch_status', 'Pending')
          .order('title'),
        supabase
          .from('library_series')
          .select('series_code, title, year_released, progress, watch_status, poster_path')
          .in('watch_status', ['Not Started', 'Pending'])
          .order('title'),
      ])
      const failed = moviesRes.error || seriesRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setMovies(moviesRes.data)
        setSeries(seriesRes.data)
      }
      setLoading(false)
    }
    load()
  }, [visited, changes])

  const isMovies = view === 'movies'
  const items = isMovies ? movies : series.filter((s) => s.watch_status === group)
  const codeKey = isMovies ? 'movie_code' : 'series_code'
  const pages = usePages(items, `${view}-${group}`)
  const countOf = (status) => series.filter((s) => s.watch_status === status).length

  const current = GROUPS.find((g) => g.id === group)

  return (
    <section className="library">
      <h1 className="sr-only">Watchlist</h1>
      <DailyPick active={active} hidden={pages.page !== 1} onOpen={setOpen} />
      <div className="library-row">
        <Toggle
          view={view}
          onChange={(next) => {
            setView(next)
            setChoosing(false)
          }}
          options={[
            { id: 'movies', label: 'Movies' },
            { id: 'series', label: 'Series' },
          ]}
        />
        {!loading && !error && isMovies && (
          <p className="library-count" aria-live="polite">
            {items.length} movies
          </p>
        )}
        {!loading && !error && !isMovies && (
          <button
            type="button"
            className="rw-choice"
            aria-label={`Showing ${current.label}, ${items.length} series`}
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            {current.label} {items.length} {'\u25BE'}
          </button>
        )}
      </div>

      {choosing && !isMovies && (
        <>
          <div className="rw-shade" onClick={() => setChoosing(false)} />
          <div
            className="rw-sheet"
            onKeyDown={(e) => e.key === 'Escape' && setChoosing(false)}
          >
            <div className="rw-filters" role="group" aria-label="Which series">
              {GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={group === g.id ? 'rw-pill active' : 'rw-pill'}
                  aria-pressed={group === g.id}
                  onClick={() => {
                    setGroup(g.id)
                    setChoosing(false)
                  }}
                >
                  {g.label} {countOf(g.id)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {open && (
        <TitleDetails key={open.code} {...open} onClose={() => setOpen(null)} />
      )}

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}

      {!loading && !error && (
        <>
          {items.length === 0 && <p className="note">Nothing waiting here.</p>}
          <ul className="grid">
            {pages.pageItems.map((item) => (
              <li key={item[codeKey]}>
                <button
                  type="button"
                  className="tile"
                  aria-haspopup="dialog"
                  onClick={() =>
                    setOpen({ type: isMovies ? 'movie' : 'series', code: item[codeKey] })
                  }
                >
                  <Poster path={item.poster_path} title={item.title} />
                  <span className="tile-title">{item.title}</span>
                  <span className="tile-sub">
                    {[item.year_released, !isMovies && item.progress]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pager {...pages} />
        </>
      )}
    </section>
  )
}
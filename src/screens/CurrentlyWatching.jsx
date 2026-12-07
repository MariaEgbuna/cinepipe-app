import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatRuntime, statusClass } from '../format'
import { PosterButton } from '../Poster'
import LogSheet from '../LogSheet'
import SeriesSheet from '../SeriesSheet'
import { useWatchChanges } from '../logWatch'

// One block per episode. Very long seasons get a single bar instead.
function Episodes({ watched, total }) {
  const count = Number(total)
  if (!Number.isInteger(count) || count <= 0) return null
  const done = Math.min(count, Math.max(0, Number(watched) || 0))
  const label = `${done} of ${count} episodes watched`

  if (count > 24) {
    return (
      <span className="episode-bar" role="img" aria-label={label}>
        <span style={{ width: `${(done / count) * 100}%` }} />
      </span>
    )
  }

  return (
    <div
      className="episodes"
      style={{ '--count': count }}
      role="img"
      aria-label={label}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={i < done ? 'episode done' : 'episode'} />
      ))}
    </div>
  )
}

const joined = (parts) => parts.filter(Boolean).join(' · ')

function Card({ item, meta, progress, onOpen, children }) {
  return (
    <li className="watching-card">
      <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
      <div className="watching-info">
        <div>
          <h3 className="watching-title">{item.title}</h3>
          <p className="detail">{meta}</p>
          {item.watch_status && item.watch_status !== 'Ongoing' && (
            <span className={statusClass(item.watch_status)}>
              {item.watch_status}
            </span>
          )}
        </div>
        <div>
          {progress && <p className="watching-progress">{progress}</p>}
          {children}
        </div>
      </div>
    </li>
  )
}

export default function CurrentlyWatching({ onOpen }) {
  const [series, setSeries] = useState([])
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sheet, setSheet] = useState(null)
  const changes = useWatchChanges()

  // Runs when the app opens, and again after a watch is logged: asks Supabase for both lists
  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [seriesRes, moviesRes] = await Promise.all([
        supabase
          .from('now_watching_series')
          .select(
            'log_id, series_code, title, year_released, country, platform, season_no, episodes_watched, season_episodes, start_date, is_rewatch, watch_status, device, poster_path',
          ),
        supabase
          .from('now_watching_movies')
          .select(
            'log_id, movie_code, title, year_released, country, runtime_mins, start_date, is_rewatch, poster_path',
          ),
      ])
      const failed = seriesRes.error || moviesRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setSeries(seriesRes.data)
        setMovies(moviesRes.data)
      }
      setLoading(false)
    }
    load()
  }, [changes])

  function openSheet(item, kind) {
    setSheet({
      movie: { code: item.movie_code, title: item.title, year: item.year_released },
      kind,
      watch: item,
    })
  }

  function openSeries(item, kind) {
    setSheet({
      series: { code: item.series_code, title: item.title, year: item.year_released },
      kind,
      watch: item,
    })
  }

  return (
    <section className="home-section">
      <div className="home-head">
        <h2>Currently watching</h2>
      </div>

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}
      {!loading && !error && series.length + movies.length === 0 && (
        <p className="note">Nothing in progress right now.</p>
      )}

      {series.length > 0 && (
        <ul className="watching">
          {series.map((item) => (
            <Card
              key={item.log_id}
              item={item}
              meta={joined([item.year_released, item.country, item.platform])}
              progress={joined([
                `S${String(item.season_no).padStart(2, '0')}`,
                `${item.episodes_watched}/${item.season_episodes ?? '?'} episodes`,
                item.is_rewatch ? 'Rewatch' : null,
              ])}
              onOpen={() => onOpen({ type: 'series', code: item.series_code })}
            >
              <Episodes watched={item.episodes_watched} total={item.season_episodes} />
              <div className="log-actions">
                <button
                  type="button"
                  className="log-btn"
                  onClick={() => openSeries(item, 'progress')}
                >
                  {item.watch_status === 'On-Hold' ? 'Resume' : 'Update'}
                </button>
                <button
                  type="button"
                  className="log-btn log-btn-quiet"
                  onClick={() => openSeries(item, 'drop')}
                >
                  Drop
                </button>
              </div>
            </Card>
          ))}
        </ul>
      )}

      {/* only there when a movie is in progress */}
      {movies.length > 0 && (
        <>
          <h3 className="watching-label">Movies</h3>
          <ul className="watching">
            {movies.map((item) => (
              <Card
                key={item.log_id}
                item={item}
                meta={joined([
                  item.year_released,
                  item.country,
                  formatRuntime(item.runtime_mins),
                ])}
                progress={item.is_rewatch ? 'Rewatch' : null}
                onOpen={() => onOpen({ type: 'movie', code: item.movie_code })}
              >
                <div className="log-actions">
                  <button
                    type="button"
                    className="log-btn"
                    onClick={() => openSheet(item, 'finish')}
                  >
                    Finish
                  </button>
                  <button
                    type="button"
                    className="log-btn log-btn-quiet"
                    onClick={() => openSheet(item, 'drop')}
                  >
                    Drop
                  </button>
                </div>
              </Card>
            ))}
          </ul>
        </>
      )}

      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </section>
  )
}
import { useOwner } from '../owner'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatDate, formatRuntime } from '../format'
import { PosterButton } from '../Poster'
import LogSheet from '../LogSheet'
import SeriesSheet from '../SeriesSheet'
import { holdSeason, showToast, useWatchChanges } from '../logWatch'

const joined = (parts) => parts.filter(Boolean).join(' · ')
const season = (n) => `S${String(n).padStart(2, '0')}`

// "7 Dec", with the year only if it isn't this one
function shortDate(iso) {
  const text = formatDate(iso)
  return text?.replace(` ${new Date().getFullYear()}`, '')
}

// What you touched last comes first, and seasons on hold go to the end.
// Until app-views.sql has been run there is no last_updated, so the start
// date decides instead.
function inOrder(series, movies) {
  const items = [
    ...series.map((s) => ({ ...s, type: 'series', code: s.series_code })),
    ...movies.map((m) => ({ ...m, type: 'movie', code: m.movie_code })),
  ]
  const held = (item) => Number(item.watch_status === 'On-Hold')
  const time = (item) => Date.parse(item.last_updated ?? item.start_date) || 0
  return items.sort(
    (a, b) => held(a) - held(b) || time(b) - time(a) || b.log_id - a.log_id,
  )
}

function Card({ item, onOpen, onMain, onMore }) {
  const isOwner = useOwner()
  const isMovie = item.type === 'movie'
  const total = Number(item.season_episodes)
  const done = Number(item.episodes_watched) || 0
  const onHold = item.watch_status === 'On-Hold'
  const facts = isMovie
    ? joined([
        formatRuntime(item.runtime_mins),
        item.start_date && `Started ${shortDate(item.start_date)}`,
        item.is_rewatch && 'Rewatch',
      ])
    : joined([
        season(item.season_no),
        `${done} of ${item.season_episodes ?? '?'}`,
        item.is_rewatch && 'Rewatch',
        onHold && 'On hold',
      ])

  return (
    <li className="now-card">
      <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
      <div className="now-info">
        <span className={`type-label type-${item.type}`}>
          {isMovie ? 'Movie' : 'Series'}
        </span>
        <h3 className="now-title">{item.title}</h3>
        <p className="now-facts">{facts}</p>
        {!isMovie && total > 0 && (
          <div
            className="now-bar"
            role="img"
            aria-label={`${done} of ${total} episodes watched`}
          >
            <span style={{ width: `${Math.min(100, (done / total) * 100)}%` }} />
          </div>
        )}
        {isOwner && (
          <div className="now-actions">
            <button type="button" className="now-main" onClick={onMain}>
              {isMovie ? 'Finish' : onHold ? 'Resume' : 'Update'}
            </button>
            <button
              type="button"
              className="now-more"
              aria-label={`More for ${item.title}`}
              aria-haspopup="dialog"
              onClick={onMore}
            >
              {'⋯'}
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

// The choices behind the three dots
function MoreSheet({ item, onHold, onDrop, onEdit, onClose }) {
  const dialog = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="log-sheet"
      aria-label={item.title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="log-body">
        <div className="log-grip" aria-hidden="true" />
        <h2 className="log-title">{item.title}</h2>
        <div className="log-links">
          {item.type === 'series' && item.watch_status !== 'On-Hold' && (
            <button type="button" onClick={onHold}>
              Put on hold
            </button>
          )}
          <button type="button" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="log-delete" onClick={onDrop}>
            Drop
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default function CurrentlyWatching({ onOpen }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [more, setMore] = useState(null)
  const [position, setPosition] = useState(1)
  const list = useRef(null)
  const changes = useWatchChanges()

  // Runs when the app opens, and again after a watch is logged
  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Missing Supabase settings. Check .env.local, then restart npm run dev.')
        setLoading(false)
        return
      }
      const [seriesRes, moviesRes] = await Promise.all([
        supabase.from('now_watching_series').select('*'),
        supabase.from('now_watching_movies').select('*'),
      ])
      const failed = seriesRes.error || moviesRes.error
      if (failed) {
        setError(failed.message)
      } else {
        setItems(inOrder(seriesRes.data, moviesRes.data))
        // the card you changed moves to the front, so show the front
        list.current?.scrollTo({ left: 0 })
        setPosition(1)
      }
      setLoading(false)
    }
    load()
  }, [changes])

  // The card nearest the left edge, for "2 of 4"
  function onScroll() {
    const el = list.current
    const cards = [...el.children]
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
    const width = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 1
    setPosition(atEnd ? cards.length : Math.round(el.scrollLeft / width) + 1)
  }

  // A sheet for this watch. watch is the row it starts from.
  function openSheet(item, kind, watch = item) {
    const title = { code: item.code, title: item.title, year: item.year_released }
    setSheet(
      item.type === 'movie'
        ? { movie: title, kind, watch }
        : { series: title, kind, watch },
    )
  }

  // Editing needs the saved watch, with its rating, review and the rest
  async function edit(item) {
    setMore(null)
    const { data, error: failed } = await supabase
      .from('watch_history')
      .select('*')
      .eq('media_type', item.type)
      .eq('log_id', item.log_id)
      .single()
    if (failed) showToast(failed.message)
    else openSheet(item, 'edit', data)
  }

  async function hold(item) {
    setMore(null)
    const { error: failed } = await holdSeason(item.log_id)
    showToast(failed ?? `${season(item.season_no)} is on hold.`)
  }

  // "2 series · 1 movie", leaving out a kind with none
  const seriesCount = items.filter((i) => i.type === 'series').length
  const movieCount = items.length - seriesCount
  const breakdown = joined([
    seriesCount && `${seriesCount} series`,
    movieCount && `${movieCount} ${movieCount === 1 ? 'movie' : 'movies'}`,
  ])

  return (
    <section className="home-section">
      <div className="section-head">
        <h2>Currently watching</h2>
        {items.length > 0 && (
          <p className="head-count">
            {/* phones show the card you're on, wider screens what's in progress */}
            {items.length > 1 && (
              <span className="now-position">
                {Math.min(position, items.length)} of {items.length}
              </span>
            )}
            <span className="now-total">{breakdown}</span>
          </p>
        )}
      </div>

      {loading && <p className="note">Loading...</p>}
      {error && <p className="note note-error">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="note">Nothing in progress right now.</p>
      )}

      {items.length > 0 && (
        <ul className="now-list" ref={list} onScroll={onScroll}>
          {items.map((item) => (
            <Card
              key={`${item.type}-${item.log_id}`}
              item={item}
              onOpen={() => onOpen({ type: item.type, code: item.code })}
              onMain={() =>
                openSheet(item, item.type === 'movie' ? 'finish' : 'progress')
              }
              onMore={() => setMore(item)}
            />
          ))}
        </ul>
      )}

      {more && (
        <MoreSheet
          item={more}
          onHold={() => hold(more)}
          onEdit={() => edit(more)}
          onDrop={() => {
            setMore(null)
            openSheet(more, 'drop')
          }}
          onClose={() => setMore(null)}
        />
      )}
      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </section>
  )
}

import { useOwner } from '../owner'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatDate, formatRuntime, seasonCode } from '../format'
import { PosterButton } from '../Poster'
import Icon from '../Icon'
import LogSheet from '../LogSheet'
import SeriesSheet from '../SeriesSheet'
import { holdSeason, showToast, useWatchChanges } from '../logWatch'
import { shareWatching } from '../shareWatching'
import { usePosterColour } from '../posterColour'
import { useShare } from '../useShare'

const joined = (parts) => parts.filter(Boolean).join(' · ')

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

// An icon on its own: the name is read out, and shows on hover
function Action({ icon, label, title, className, onClick }) {
  return (
    <button
      type="button"
      className={`now-icon ${className ?? ''}`}
      aria-label={`${label} ${title}`}
      title={label}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
    </button>
  )
}

function Card({ item, onOpen, onMain, onPause, onEdit, onDrop }) {
  const isOwner = useOwner()
  const isMovie = item.type === 'movie'
  const total = Number(item.season_episodes)
  const done = Number(item.episodes_watched) || 0
  const onHold = item.watch_status === 'On-Hold'
  const colour = usePosterColour(item.poster_path)
  const left = !isMovie && total > done ? total - done : 0
  const facts = isMovie
    ? joined([
        formatRuntime(item.runtime_mins),
        item.start_date && `Started ${shortDate(item.start_date)}`,
        item.is_rewatch && 'Rewatch',
      ])
    : joined([
        seasonCode(item.season_no),
        `${done} of ${item.season_episodes ?? '?'}`,
        item.is_rewatch && 'Rewatch',
      ])

  return (
    <li
      className={onHold ? 'now-card now-held' : 'now-card'}
      style={colour && { '--glow-h': colour.hue, '--glow-s': `${colour.saturation}%` }}
    >
      <PosterButton path={item.poster_path} title={item.title} onClick={onOpen} />
      <div className="now-info">
        <div className="now-top">
          <span className={`type-label type-${item.type}`}>
            {isMovie ? 'Movie' : 'Series'}
          </span>
          {onHold && <span className="now-hold">On hold</span>}
        </div>
        <h3 className="now-title">{item.title}</h3>
        <p className="now-facts">
          <span>{facts}</span>
          {left > 0 && <strong>{left} left</strong>}
        </p>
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
            <Action
              icon={isMovie ? 'check' : onHold ? 'play' : 'forward'}
              label={isMovie ? 'Finish' : onHold ? 'Resume' : 'Update'}
              title={item.title}
              className="now-icon-main"
              onClick={onMain}
            />
            {!isMovie && !onHold && (
              <Action icon="pause" label="Put on hold" title={item.title} onClick={onPause} />
            )}
            <Action icon="pencil" label="Edit" title={item.title} onClick={onEdit} />
            <Action
              icon="ban"
              label="Drop"
              title={item.title}
              className="now-icon-drop"
              onClick={onDrop}
            />
          </div>
        )}
      </div>
    </li>
  )
}

export default function CurrentlyWatching({ onOpen }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [position, setPosition] = useState(1)
  const list = useRef(null)
  const changes = useWatchChanges()
  const isOwner = useOwner()
  const { sharing, note, share } = useShare()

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
    const { error: failed } = await holdSeason(item.log_id)
    showToast(failed ?? `${seasonCode(item.season_no)} is on hold.`)
  }

  // "2 series · 1 movie", leaving out a kind with none
  const seriesCount = items.filter((i) => i.type === 'series').length
  const movieCount = items.length - seriesCount
  const breakdown = joined([
    seriesCount && `${seriesCount} series`,
    movieCount && `${movieCount} ${movieCount === 1 ? 'movie' : 'movies'}`,
  ])

  // the picture says "Now watching", so seasons on hold stay out of it
  const forPicture = items
    .filter((i) => i.watch_status !== 'On-Hold')
    .map((i) => ({
      name: i.title,
      type: i.type,
      poster: i.poster_path,
      season: i.season_no,
      watched: Number(i.episodes_watched) || 0,
      total: i.season_episodes,
    }))

  return (
    <section className="home-section">
      <div className="section-head">
        <div className="now-head">
          <h2>Currently watching</h2>
          {isOwner && forPicture.length > 0 && (
            <button
              type="button"
              className="icon-button"
              aria-label="Share what I am watching"
              title="Share what I am watching"
              disabled={sharing}
              onClick={() => share(() => shareWatching(forPicture))}
            >
              <Icon name="share" size={18} />
            </button>
          )}
        </div>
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

      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}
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
              onPause={() => hold(item)}
              onEdit={() => edit(item)}
              onDrop={() => openSheet(item, 'drop')}
            />
          ))}
        </ul>
      )}

      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </section>
  )
}

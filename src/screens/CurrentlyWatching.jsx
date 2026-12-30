import { useOwner } from '../owner'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatDate, formatRuntime, seasonCode } from '../format'
import Icon from '../Icon'
import LogSheet from '../LogSheet'
import SeriesSheet from '../SeriesSheet'
import { holdSeason, setProgress, showError, showToast, useWatchChanges } from '../logWatch'
import { shareWatching } from '../shareWatching'
import { useShare } from '../useShare'
import { useDismiss } from '../useDismiss'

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

const TMDB_WIDE = 'https://image.tmdb.org/t/p/w780'
const TMDB_TALL = 'https://image.tmdb.org/t/p/w500'

// What the share picture needs to know about one card
const forShare = (i) => ({
  name: i.title,
  type: i.type,
  poster: i.poster_path,
  backdrop: i.backdrop_path,
  runtime: i.runtime_mins,
  season: i.season_no,
  watched: Number(i.episodes_watched) || 0,
  total: i.season_episodes,
})

// The wide picture, or the top of the poster while there is none
function Picture({ item, onOpen }) {
  const [failed, setFailed] = useState([])
  const source = [
    item.backdrop_path && `${TMDB_WIDE}${item.backdrop_path}`,
    item.poster_path && `${TMDB_TALL}${item.poster_path}`,
  ].find((url) => url && !failed.includes(url))

  return (
    <button
      type="button"
      className="now-picture"
      aria-label={`Details for ${item.title}`}
      onClick={onOpen}
    >
      {source ? (
        <img
          className={source.startsWith(TMDB_TALL) ? 'now-crop' : undefined}
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed((list) => [...list, source])}
        />
      ) : (
        <span className="now-blank" aria-hidden="true">{item.title}</span>
      )}
    </button>
  )
}

// The "..." button and the choices behind it
function More({ title, actions }) {
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  const trigger = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, area, close, trigger)

  return (
    <div className="now-more" ref={area}>
      <button
        ref={trigger}
        type="button"
        className="now-more-button"
        aria-label={`More for ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-back={open || undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div className="list-sort-menu" role="menu">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              className={a.danger ? 'now-danger' : undefined}
              onClick={() => {
                close()
                trigger.current.focus()
                a.onClick()
              }}
            >
              <span>{a.label}</span>
              <Icon name={a.icon} size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Card({ item, busy, sharing, onOpen, onMain, onShare, onUpdate, onPause, onEdit, onDrop }) {
  const isOwner = useOwner()
  const isMovie = item.type === 'movie'
  const total = Number(item.season_episodes)
  const done = Number(item.episodes_watched) || 0
  const onHold = item.watch_status === 'On-Hold'
  const next = !isMovie && total > done ? done + 1 : null
  // under the title: how long a movie is, or the season and how far in
  const facts = isMovie
    ? joined([
        formatRuntime(item.runtime_mins),
        item.start_date && `Started ${shortDate(item.start_date)}`,
        item.is_rewatch && 'Rewatch',
      ])
    : joined([
        seasonCode(item.season_no),
        total > 0 && `${done} of ${total}`,
        item.is_rewatch && 'Rewatch',
      ])

  // the button is an icon alone, with these words for hover and screen readers
  const [icon, label] = isMovie
    ? ['check', 'Finish']
    : onHold
      ? ['play', 'Resume']
      : next
        ? ['plus', `Log episode ${next}`]
        : ['forward', 'Update progress']

  const actions = [
    // the picture says "Currently Watching", so not for a season on hold
    !onHold && !sharing && { label: 'Share', icon: 'share', onClick: onShare },
    !isMovie && { label: 'Update progress', icon: 'forward', onClick: onUpdate },
    !isMovie && !onHold && { label: 'Put on hold', icon: 'pause', onClick: onPause },
    { label: 'Edit', icon: 'pencil', onClick: onEdit },
    { label: 'Drop', icon: 'ban', danger: true, onClick: onDrop },
  ].filter(Boolean)

  return (
    <li className={onHold ? 'now-card now-held' : 'now-card'}>
      <div className="now-shot">
        <Picture item={item} onOpen={onOpen} />
        {!isMovie && total > 0 && (
          <div
            className="now-bar"
            role="img"
            aria-label={`${done} of ${total} episodes watched`}
          >
            <span style={{ width: `${Math.min(100, (done / total) * 100)}%` }} />
          </div>
        )}
      </div>
      <div className="now-body">
        <div className="now-info">
          <h3 className="now-title">{item.title}</h3>
          {facts && <p className="now-facts">{facts}</p>}
        </div>
        {isOwner && (
          <div className="now-actions">
            <button
              type="button"
              className="now-main"
              aria-label={label}
              title={label}
              disabled={busy}
              onClick={onMain}
            >
              <Icon name={icon} size={18} />
            </button>
            <More title={item.title} actions={actions} />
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
  // the season whose next episode is being saved
  const [saving, setSaving] = useState(null)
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
    if (failed) showError(failed.message)
    else openSheet(item, 'edit', data)
  }

  async function hold(item) {
    const { error: failed } = await holdSeason(item.log_id)
    if (failed) showError(failed)
    else showToast(`${item.title} ${seasonCode(item.season_no)} is on hold.`)
  }

  // One tap logs the next episode, with a way back. The last one of a season
  // opens the sheet instead, to rate it.
  async function nextEpisode(item) {
    const done = Number(item.episodes_watched) || 0
    if (done + 1 >= item.season_episodes) {
      openSheet(item, 'finish')
      return
    }
    setSaving(item.log_id)
    const { error: failed } = await setProgress(item.log_id, done + 1)
    setSaving(null)
    if (failed) {
      showError(failed)
      return
    }
    showToast(`${item.title}: episode ${done + 1} logged.`, {
      label: 'Undo',
      run: async () => {
        const undone = await setProgress(item.log_id, done)
        if (undone.error) showError(undone.error)
        else showToast(`${item.title}: back to ${done} of ${item.season_episodes}.`)
      },
    })
  }

  function main(item) {
    if (item.type === 'movie') openSheet(item, 'finish')
    else if (item.watch_status === 'On-Hold') openSheet(item, 'progress')
    else if (Number(item.episodes_watched) < item.season_episodes) nextEpisode(item)
    else openSheet(item, 'progress')
  }

  // seasons on hold have a row of their own, under what I'm watching
  const active = items.filter((i) => i.watch_status !== 'On-Hold')
  const held = items.filter((i) => i.watch_status === 'On-Hold')

  // "2 series · 1 movie", leaving out a kind with none
  const seriesCount = active.filter((i) => i.type === 'series').length
  const movieCount = active.length - seriesCount
  const breakdown = joined([
    seriesCount && `${seriesCount} series`,
    movieCount && `${movieCount} ${movieCount === 1 ? 'movie' : 'movies'}`,
  ])

  // the picture says "Currently Watching", so seasons on hold stay out of it
  const forPicture = active.map(forShare)

  const card = (item) => (
    <Card
      key={`${item.type}-${item.log_id}`}
      item={item}
      onOpen={() => onOpen({ type: item.type, code: item.code })}
      busy={saving === item.log_id}
      sharing={sharing}
      onShare={() => share(() => shareWatching([forShare(item)]))}
      onMain={() => main(item)}
      onUpdate={() => openSheet(item, 'progress')}
      onPause={() => hold(item)}
      onEdit={() => edit(item)}
      onDrop={() => openSheet(item, 'drop')}
    />
  )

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
        {active.length > 0 && (
          <p className="head-count">
            {/* phones show the card you're on, wider screens what's in progress */}
            {active.length > 1 && (
              <span className="now-position">
                {Math.min(position, active.length)} of {active.length}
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
      {!loading && !error && active.length === 0 && (
        <p className="note">Nothing in progress right now.</p>
      )}

      {active.length > 0 && (
        <ul className="now-list" ref={list} onScroll={onScroll}>
          {active.map(card)}
        </ul>
      )}

      {held.length > 0 && (
        <>
          <h3 className="now-held-title">On hold</h3>
          <ul className="now-held-list">{held.map(card)}</ul>
        </>
      )}

      {sheet?.series && <SeriesSheet {...sheet} onClose={() => setSheet(null)} />}
      {sheet?.movie && <LogSheet {...sheet} onClose={() => setSheet(null)} />}
    </section>
  )
}

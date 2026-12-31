// A list as review pictures: watched titles with score and review, then one
// "Still to watch" page. A Post holds 3 reviews, a Pin 4.
import {
  BODY, MONO, TITLE_SERIF, WIDTH,
  drawFooter, fit, loadAssets, newCanvas, pictureColours, text, wrap,
} from './shareImage'
import { loadPoster, poster } from './shareTop'
import { HEADS, frame } from './shareSizes'
import { fitReview } from './shareMonth'
import { formatRating } from './format'
import { ratingColour } from './topRated'

const PAD = 20
const INNER = WIDTH - PAD * 2
const PER_PAGE = { post: 3, pin: 4 }
const TOP = { post: 9, pin: 8 } // fills every picture
const LATER_ROWS = { post: 2, pin: 4 } // rows of 3 on the Still to watch page

// watches are rows of watch_history. A movie takes its latest score and review.
// A series averages the latest score of each season.
export function scoreOf(watches, { type, code }) {
  const mine = watches
    .filter((w) => w.media_type === type && String(w.code) === String(code) && w.watch_status === 'Finished')
    .sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? '') || b.log_id - a.log_id)
  const seasons = new Map()
  for (const w of mine) {
    if (w.rating !== null && !seasons.has(w.season_no)) seasons.set(w.season_no, Number(w.rating))
  }
  const all = [...seasons.values()]
  return {
    rating: all.length ? all.reduce((sum, n) => sum + n, 0) / all.length : null,
    review: mine.find((w) => w.review)?.review.replace(/\s+/g, ' ').trim() ?? '',
  }
}

// whole sentences only, when a review is too long for its space
function cleanReview(ctx, review, width, height) {
  const whole = (value) => {
    ctx.font = `9px ${BODY}`
    return wrap(ctx, value, width, Infinity).length <= Math.floor(height / 12)
  }
  let value = review
  if (!whole(value)) {
    let kept = ''
    for (const sentence of review.match(/[^.!?]+[.!?]+\s*/g) ?? []) {
      if (!whole(kept + sentence)) break
      kept += sentence
    }
    value = kept.trim() || review
  }
  return fitReview(ctx, value, width, height, 12.5, 9)
}

async function page(size, name, label, titles, paint) {
  const posters = await Promise.all(titles.map((t) => loadPoster(t.poster_path)))
  const { canvas, ctx } = newCanvas(size.height)
  const c = pictureColours()
  const { top, bottom } = frame(size)
  const head = HEADS[size.id]
  text(ctx, fit(ctx, name, INNER), WIDTH / 2, top + head.titleY, `${head.title}px ${TITLE_SERIF}`, c.text, 'center')
  text(ctx, label, WIDTH / 2, top + head.subY, `600 ${head.sub}px ${BODY}`, c.best, 'center')
  paint(ctx, posters, top + head.height + 4, bottom)
  drawFooter(ctx, size.height)
  return canvas
}

function reviewRows(size, titles) {
  return (ctx, posters, top, bottom) => {
    const c = pictureColours()
    const rowH = (bottom - top) / PER_PAGE[size.id]
    const posterH = Math.min(rowH - 10, 130)
    const posterW = posterH / 1.5
    const x = PAD + posterW + 12
    const width = WIDTH - PAD - x
    titles.forEach((t, i) => {
      const y = top + rowH * i + (rowH - posterH) / 2
      poster(ctx, posters[i], PAD, y, posterW, posterH)
      ctx.font = `16px ${TITLE_SERIF}`
      const lines = wrap(ctx, t.title, width - 40, 2)
      lines.forEach((line, n) => text(ctx, line, x, y + 9 + n * 17, `16px ${TITLE_SERIF}`, c.text))
      if (t.rating !== null) {
        text(ctx, formatRating(t.rating), WIDTH - PAD, y + 9, `700 14px ${MONO}`, ratingColour(t.rating), 'right')
      }
      if (!t.review) return
      let at = y + lines.length * 17 + 8
      const fitted = cleanReview(ctx, t.review, width, y + posterH - at)
      for (const line of fitted.lines) {
        text(ctx, line, x, at + 6, `${fitted.size}px ${BODY}`, c.muted)
        at += fitted.size + 3
      }
    })
  }
}

function laterGrid(size, titles, more) {
  return (ctx, posters, top, bottom) => {
    const c = pictureColours()
    const rows = LATER_ROWS[size.id]
    const cellH = (bottom - top - 18) / rows
    const h = cellH - 22
    const w = h / 1.5
    const gap = 14
    const left = (WIDTH - w * 3 - gap * 2) / 2
    titles.forEach((t, i) => {
      const x = left + (i % 3) * (w + gap)
      const y = top + Math.floor(i / 3) * cellH
      poster(ctx, posters[i], x, y, w, h)
      text(ctx, '??', x + w / 2, y + h + 11, `700 12px ${MONO}`, c.muted, 'center')
    })
    if (more > 0) text(ctx, `+${more} more`, WIDTH / 2, bottom - 8, `12px ${BODY}`, c.muted, 'center')
  }
}

// titles carry title, poster_path, watched, rating and review
export async function drawReviews({ name, titles }, size, topOnly) {
  await loadAssets().catch(() => {})
  let seen = titles.filter((t) => t.watched)
  const later = topOnly ? [] : titles.filter((t) => !t.watched)
  if (topOnly) {
    seen = seen
      .filter((t) => t.rating !== null)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, TOP[size.id])
  }
  const each = PER_PAGE[size.id]
  const pages = []
  // one at a time, so a long list does not fill a phone's memory with posters
  for (let i = 0; i < seen.length; i += each) {
    const slice = seen.slice(i, i + each)
    pages.push(await page(size, name, 'Watched', slice, reviewRows(size, slice)))
  }
  if (later.length) {
    const slice = later.slice(0, LATER_ROWS[size.id] * 3)
    pages.push(await page(size, name, 'Still to watch', slice, laterGrid(size, slice, later.length - slice.length)))
  }
  return pages
}

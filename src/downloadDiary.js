// Every watch, with its rating and review, as a CSV file for Excel or Sheets
import { fetchAll, fetchLibrary } from './fetchAll'
import { showError, showToast, todayLagos } from './logWatch'

// quotes are doubled, and text starting like a formula is kept as plain text
function cell(value) {
  let text = String(value ?? '')
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export async function downloadDiary() {
  const [watches, movies, series] = await Promise.all([
    fetchAll('watch_history'),
    fetchLibrary('library_movies', 'movie_code,title'),
    fetchLibrary('library_series', 'series_code,title'),
  ])
  if (watches.error || movies.error || series.error) return showError('Could not download your diary.')

  const titles = new Map([
    ...movies.data.map((m) => [`movie:${m.movie_code}`, m.title]),
    ...series.data.map((s) => [`series:${s.series_code}`, s.title]),
  ])
  const head = ['Title', 'Type', 'Season', 'Started', 'Ended', 'Status', 'Rewatch', 'Rating', 'Review']
  const rows = [...watches.data]
    .sort((a, b) => (a.end_date ?? a.start_date ?? '').localeCompare(b.end_date ?? b.start_date ?? ''))
    .map((w) => [
      titles.get(`${w.media_type}:${w.code}`) ?? w.code,
      w.media_type,
      w.season_no,
      w.start_date,
      w.end_date,
      w.watch_status,
      w.is_rewatch ? 'Yes' : 'No',
      w.rating,
      w.review,
    ])
  const csv = [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')

  // the mark at the start makes Excel read accents properly
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `cinepipe-diary-${todayLagos()}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  showToast('Diary saved to your downloads.')
}

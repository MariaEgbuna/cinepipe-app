// Refreshes every show that has not ended, then names the ones with a new season
import { refreshTitle } from './addTitle'
import { fetchLibrary } from './fetchAll'
import { libraryChanged, showError, showToast } from './logWatch'

const OVER = ['Ended', 'Canceled']
let running = false // one check at a time, even if the menu is reopened

const shows = () => fetchLibrary('library_series', 'series_code,title,tmdb_id,total_seasons,show_status')

export async function checkSeasons() {
  if (running) return showToast('Still checking.')
  running = true
  try {
    const before = await shows()
    if (before.error) return showError('Could not check for new seasons.')
    const open = before.data.filter((s) => s.tmdb_id && !OVER.includes(s.show_status))
    let failed = 0
    // one at a time, to go easy on TMDB
    for (const [i, show] of open.entries()) {
      showToast(`Checking ${i + 1} of ${open.length}: ${show.title}`)
      const { error } = await refreshTitle('series', show.tmdb_id)
      if (error) failed += 1
    }
    const after = await shows()
    libraryChanged()
    if (after.error) return showError('Checked, but could not read the results.')
    const had = new Map(open.map((s) => [s.series_code, s.total_seasons]))
    const fresh = after.data.filter((s) => had.has(s.series_code) && s.total_seasons > had.get(s.series_code))
    const found = fresh.length ? `New seasons: ${fresh.map((s) => s.title).join(', ')}.` : 'No new seasons.'
    if (failed) showError(`${found} ${failed} could not be checked.`)
    else showToast(found)
  } finally {
    running = false
  }
}

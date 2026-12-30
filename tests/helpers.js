// Made-up watches for the tests. Change only the fields a test is about.
let next = 1

export function watch(fields = {}) {
  const log_id = fields.log_id ?? next++
  return {
    log_id,
    media_type: 'movie',
    code: `T${log_id}`,
    season_no: null,
    watch_status: 'Finished',
    start_date: '2027-03-01',
    end_date: '2027-03-02',
    rating: null,
    review: null,
    is_rewatch: false,
    device: 'Phone',
    ...fields,
  }
}

export const season = (code, season_no, fields = {}) =>
  watch({ media_type: 'series', code, season_no, ...fields })

// minutes watched, looked up the way the app does it
export const minutesFor = (pairs) =>
  new Map(pairs.map(([w, mins]) => [`${w.media_type}-${w.log_id}`, mins]))

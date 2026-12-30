import { describe, expect, test, vi } from 'vitest'
import { favourites, genreRatings, summarise, summariseAll } from '../src/statsSummary'
import { watchDate } from '../src/watchDate'
import { minutesFor, season, watch } from './helpers'

vi.mock('../src/theme', () => ({ currentTheme: () => 'dark' }))

const titles = new Map()

test('a watch is dated by its finish date, or else its start date', () => {
  expect(watchDate(watch({ end_date: '2027-05-04' }))).toBe('2027-05-04')
  expect(watchDate(watch({ start_date: '2027-05-01', end_date: null }))).toBe('2027-05-01')
})

describe('one year', () => {
  const movie = watch()
  const again = watch({ code: movie.code, is_rewatch: true })
  const first = season('S', 1)
  const second = season('S', 2, { is_rewatch: true })
  const dropped = watch({ watch_status: 'Dropped' })
  const minutes = minutesFor([[movie, 90], [again, 90], [first, 400], [second, 400], [dropped, 500]])
  const year = summarise([movie, again, first, second, dropped], minutes, titles)

  test('counts every finished movie watch, and each series once', () => {
    expect(year).toMatchObject({ movies: 2, series: 1, seasons: 2 })
    expect(year).toMatchObject({ movieRewatches: 1, seriesRewatched: 1 })
  })

  test('counts hours from finished watches only', () => {
    expect(year).toMatchObject({ hours: 16, movieHours: 3, seriesHours: 13 })
  })

  test('takes the busiest month from finished movies and seasons', () => {
    expect(year).toMatchObject({ busiest: ['March'], busiestCount: 4 })
  })

  test('includes rewatches in the average', () => {
    const rows = [watch({ rating: 9 }), watch({ rating: 7, is_rewatch: true })]
    expect(summarise(rows, new Map(), titles).average).toBe(8)
  })
})

test('all time counts each movie and series once, but every viewing', () => {
  const movie = watch()
  const rows = [movie, watch({ code: movie.code, is_rewatch: true }), season('S', 1), season('S', 2)]
  const totals = [
    { media_type: 'Movies', hours: 3 },
    { media_type: 'Series', hours: 10 },
  ]
  expect(summariseAll(totals, rows, titles)).toMatchObject({
    movies: 1, movieWatches: 2, series: 1, seasons: 2, hours: 13,
  })
})

test('favourites leave rewatches out', () => {
  const rows = [watch({ code: 'A', rating: 7 }), watch({ code: 'B', rating: 10, is_rewatch: true })]
  expect(favourites(rows, titles)[0].name).toBe('A')
})

test('genre ratings count first watches, not rewatches', () => {
  const rows = [watch({ code: 'A', rating: 8 }), watch({ code: 'A', rating: 2, is_rewatch: true })]
  const genres = new Map([['movie:A', { genres: ['Horror'] }]])
  expect(genreRatings(rows, rows, genres)).toEqual([
    { media_type: 'Movie', genre: 'Horror', total_rated: 1, avg_rating: 8 },
  ])
})

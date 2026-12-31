import { describe, expect, test, vi } from 'vitest'
import { rankings, averageRating, topRated } from '../src/topRated'
import { season, watch } from './helpers'

// the theme needs a browser, and only matters for colours
vi.mock('../src/theme', () => ({ currentTheme: () => 'dark' }))

describe('rankings', () => {
  test('uses the latest rating of a movie', () => {
    const rows = [
      watch({ code: 'A', rating: 9, end_date: '2027-01-01' }),
      watch({ code: 'A', rating: 7, end_date: '2027-02-01' }),
    ]
    expect(topRated(rows, 'movie')[0].rating).toBe(7)
  })

  test('gives a series the average of its seasons', () => {
    const rows = [season('S', 1, { rating: 8 }), season('S', 2, { rating: 9 })]
    expect(topRated(rows, 'series')[0]).toMatchObject({ rating: 8.5, seasons: [1, 2] })
  })

  test('best holds 7.0 and up, worst holds 5.6 and under', () => {
    const rows = [7, 6.9, 5.7, 5.6].map((rating) => watch({ rating }))
    expect(rankings(rows, 'movie').map((t) => t.rating)).toEqual([7])
    expect(rankings(rows, 'movie', true).map((t) => t.rating)).toEqual([5.6])
  })

  test('breaks a tie with the most recent watch', () => {
    const rows = [
      watch({ code: 'OLD', rating: 8, end_date: '2027-01-01' }),
      watch({ code: 'NEW', rating: 8, end_date: '2027-02-01' }),
    ]
    expect(topRated(rows, 'movie')[0].watch.code).toBe('NEW')
  })
})

test('the average counts each title once, a series by its seasons', () => {
  const rows = [
    watch({ rating: 6 }),
    watch({ rating: 9 }),
    season('S', 1, { rating: 7 }),
    season('S', 2, { rating: 8 }),
  ]
  expect(averageRating(rows, 'movie')).toBe(7.5)
  expect(averageRating(rows, 'series')).toBe(7.5)
  expect(averageRating([], 'movie')).toBeNull()
})

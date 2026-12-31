import { describe, expect, test, vi } from 'vitest'
import { rankings, ratingSpread, topRated } from '../src/topRated'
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

test('the spread puts each title in its half point, a series once', () => {
  const counts = ratingSpread([
    watch({ rating: 1 }),
    watch({ rating: 7 }),
    watch({ rating: 7.4 }),
    watch({ rating: 7.5 }),
    watch({ rating: 10 }),
    // 7 and 8 average to 7.5
    season('S', 1, { rating: 7 }),
    season('S', 2, { rating: 8 }),
  ])
  expect(counts).toHaveLength(19)
  expect([counts[0], counts[12], counts[13], counts[18]]).toEqual([1, 2, 2, 1])
})

test('the spread can look at movies or series alone', () => {
  const rows = [watch({ rating: 6 }), season('S', 1, { rating: 8 })]
  expect(ratingSpread(rows, ['movie'])[10]).toBe(1)
  expect(ratingSpread(rows, ['movie'])[14]).toBe(0)
  expect(ratingSpread(rows, ['series'])[14]).toBe(1)
})

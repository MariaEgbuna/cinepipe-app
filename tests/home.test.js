import { describe, expect, test } from 'vitest'
import { monthSummary, onThisDay } from '../src/homeData'
import { monthDump } from '../src/monthDump'
import { season, watch } from './helpers'

const today = new Date(2027, 3, 10) // 10 April 2027

describe('month totals', () => {
  const march = watch({ start_date: '2027-03-01', end_date: '2027-03-02' })

  test('show last month until something happens this month', () => {
    expect(monthSummary([march], new Map(), today)).toMatchObject({ title: 'Last month', movies: 1 })
  })

  test('switch over once something is started this month', () => {
    const begun = watch({ start_date: '2027-04-02', end_date: null, watch_status: 'Watching' })
    expect(monthSummary([march, begun], new Map(), today)).toMatchObject({
      title: 'This month', movies: 0, started: 1,
    })
  })
})

test('on this day shows up to three from earlier years, newest first', () => {
  const rows = [2023, 2024, 2025, 2026, 2027].map((y) => watch({ end_date: `${y}-04-10` }))
  expect(onThisDay(rows, today).map((w) => w.end_date.slice(0, 4))).toEqual(['2026', '2025', '2024'])
})

describe('monthly picture', () => {
  const rows = [
    season('S', 1, { rating: 7 }),
    season('S', 2, { rating: 9 }),
    watch({ code: 'M', rating: 8.5 }),
    watch({ watch_status: 'Dropped' }),
  ]
  const month = monthDump(rows, '2027-03', new Map(), new Map())

  test('shows each series once, with the average of its seasons', () => {
    expect(month).toMatchObject({ movies: 1, series: 1 })
    expect(month.items.find((i) => i.key === 'series:S').rating).toBe(8)
  })

  test('picks one movie or a single season as highest rated', () => {
    expect(month.best).toMatchObject({ key: 'series:S', season: 2, rating: 9 })
  })
})

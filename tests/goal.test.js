import { describe, expect, test } from 'vitest'
import { goalProgress, goalStage } from '../src/goal'
import { season, watch } from './helpers'

const goals = [{ goal_year: 2027, movies: 100, seasons: 50 }]

describe('yearly goal', () => {
  test('counts finished movies and seasons, leaving out rewatches', () => {
    const goal = goalProgress(
      [watch(), watch({ is_rewatch: true }), season('S1', 1), season('S1', 2)],
      goals,
      '2027-03-10',
    )
    expect(goal.movies).toMatchObject({ count: 1, rewatches: 1 })
    expect(goal.seasons).toMatchObject({ count: 2, rewatches: 0 })
  })

  test('uses the finish date, not the start date', () => {
    const carried = watch({ start_date: '2027-12-30', end_date: '2028-01-02' })
    expect(goalProgress([carried], goals, '2027-12-31').movies.count).toBe(0)
    expect(goalProgress([carried], goals, '2028-01-05').movies.count).toBe(1)
  })

  test('ignores anything not finished', () => {
    const rows = ['Watching', 'Dropped', 'On-Hold'].map((watch_status) => watch({ watch_status }))
    expect(goalProgress(rows, goals, '2027-03-10').movies.count).toBe(0)
  })

  test('says how far behind an even pace I am', () => {
    // 2 July is day 183 of 365, so half of 100 movies is due
    expect(goalProgress([], goals, '2027-07-02').movies.behind).toBe(50)
  })

  test('keeps the last targets in a new year', () => {
    const goal = goalProgress([], goals, '2028-02-01')
    expect([goal.movies.total, goal.seasons.total]).toEqual([100, 50])
  })

  test('has not started before 2027', () => {
    const goal = goalProgress([], goals, '2026-12-30')
    expect(goal).toMatchObject({ year: 2027, started: false })
    expect(goal.movies.behind).toBe(0)
  })

  test('picks the right picture for the day', () => {
    const goal = goalProgress([], goals, '2027-01-01')
    expect(goalStage(goal, '2027-01-07')).toBe('kickoff')
    expect(goalStage(goal, '2027-01-08')).toBe('progress')
    expect(goalStage(goal, '2027-12-31')).toBe('wrap')
    // once something counts, the first week shows progress
    const begun = goalProgress([watch({ end_date: '2027-01-01' })], goals, '2027-01-01')
    expect(goalStage(begun, '2027-01-01')).toBe('progress')
  })
})

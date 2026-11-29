// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { addDays, weekKey, weekStart } from '../dates.ts'
import { detectPR, e1rm } from './pr.ts'
import { streak, streakGoalFor } from './streak.ts'
import { weekChange } from './trend.ts'
import { heat, regionSets } from './volume.ts'

describe('PRs', () => {
  const prior = [
    { kg: 100, reps: 5, sec: null },
    { kg: 90, reps: 8, sec: null },
  ]
  test('first ever log is a baseline, not a PR', () => {
    expect(detectPR({ kg: 100, reps: 5, sec: null }, 'weight', [])).toBeNull()
  })
  test('heavier weight → weight PR', () => {
    expect(detectPR({ kg: 102.5, reps: 3, sec: null }, 'weight', prior)).toMatchObject({
      kind: 'weight',
      previous: 100,
    })
  })
  test('same weight, more reps → e1RM PR', () => {
    expect(detectPR({ kg: 100, reps: 6, sec: null }, 'weight', prior)?.kind).toBe('e1rm')
  })
  test('more reps at a weight where e1RM is not better → rep PR', () => {
    expect(detectPR({ kg: 80, reps: 9, sec: null }, 'weight', prior)?.kind).toBe('reps_at_weight')
  })
  test('the same load re-typed in pounds is not a record (display rounding)', () => {
    const shown = 132.3 * 0.45359237 // 60 kg shown as 132.3 lb, confirmed as is: 60.0103 kg
    expect(
      detectPR({ kg: shown, reps: 5, sec: null }, 'weight', [{ kg: 60, reps: 5, sec: null }]),
    ).toBeNull()
    expect(
      detectPR({ kg: shown, reps: 6, sec: null }, 'weight', [{ kg: 60, reps: 8, sec: null }]),
    ).toBeNull()
    expect(
      detectPR({ kg: 60.25, reps: 5, sec: null }, 'weight', [{ kg: 60, reps: 5, sec: null }])?.kind,
    ).toBe('weight')
  })
  test('e1RM is only trusted up to 10 reps', () => {
    expect(e1rm(60, 12)).toBeNull()
    expect(e1rm(100, 1)).toBe(100)
  })
  test('bodyweight reps and timed holds', () => {
    expect(
      detectPR({ kg: null, reps: 15, sec: null }, 'reps', [{ kg: null, reps: 12, sec: null }])
        ?.kind,
    ).toBe('reps')
    expect(
      detectPR({ kg: null, reps: null, sec: 61 }, 'time', [{ kg: null, reps: null, sec: 60 }])
        ?.kind,
    ).toBe('time')
    expect(
      detectPR({ kg: null, reps: 10, sec: null }, 'reps', [{ kg: null, reps: 12, sec: null }]),
    ).toBeNull()
  })
})

describe('weekly streak (ADR-009)', () => {
  const monday = new Date(2026, 10, 2, 18).getTime() // Mon 2 Nov 2026, 6 pm
  const at = (week: number, day: number) => addDays(monday, week * 7 + day)

  test('rest days never break it; kept weeks chain', () => {
    const sessions = [at(0, 0), at(0, 2), at(0, 4), at(1, 1), at(1, 3), at(1, 5)]
    const s = streak({ sessions, goal: 3, paused: new Set(), now: at(2, 1) })
    expect(s.current).toBe(2)
    expect(s.thisWeek).toEqual({ done: 0, goal: 3, kept: false })
    expect(s.brokeLastWeek).toBe(false)
  })

  test('this week counts once its goal is met', () => {
    const sessions = [at(0, 0), at(0, 2), at(1, 0), at(1, 1)]
    expect(streak({ sessions, goal: 2, paused: new Set(), now: at(1, 2) }).current).toBe(2)
  })

  test('a missed week breaks it; a paused week does not', () => {
    const sessions = [at(0, 0), at(0, 2), at(2, 0), at(2, 2)]
    const broken = streak({ sessions, goal: 2, paused: new Set(), now: at(3, 0) })
    expect(broken.current).toBe(1)
    const paused = streak({
      sessions,
      goal: 2,
      paused: new Set([weekKey(at(1, 0))]),
      now: at(3, 0),
    })
    expect(paused.current).toBe(2)
    const lastWeekMissed = streak({
      sessions: [at(0, 0), at(0, 2)],
      goal: 2,
      paused: new Set(),
      now: at(2, 0),
    })
    expect(lastWeekMissed.brokeLastWeek).toBe(true)
    expect(lastWeekMissed.daysSinceLast).toBe(12)
  })

  test('empty history', () => {
    expect(streak({ sessions: [], goal: 3, paused: new Set(), now: monday })).toMatchObject({
      current: 0,
      best: 0,
      daysSinceLast: null,
    })
  })
})

describe('volume', () => {
  test('counts fractional sets from working sets only', () => {
    const v = regionSets([
      { exerciseId: 'barbell-bench-press', kind: 'work' },
      { exerciseId: 'barbell-bench-press', kind: 'work' },
      { exerciseId: 'barbell-bench-press', kind: 'warmup' },
      { exerciseId: 'no-such-exercise', kind: 'work' },
    ])
    expect(v.chest_mid).toBe(2)
    expect(v.triceps_short).toBe(1)
    expect(heat(v, { chest_mid: 4 }).chest_mid).toBe(0.5)
  })
})

describe('trend', () => {
  test('7-day moving average only looks back', async () => {
    const { movingAverage } = await import('./trend.ts')
    const day = 86_400_000
    const avg = movingAverage(
      [
        { x: 0, y: 70 },
        { x: day, y: 72 },
        { x: 10 * day, y: 80 },
      ],
      7,
    )
    expect(avg.map((p) => p.y)).toEqual([70, 71, 80])
  })
})

test("a streak goal above the plan's days (after fewer days were chosen) counts as the days", () => {
  expect(streakGoalFor(4, 3)).toBe(3)
  expect(streakGoalFor(2, 3)).toBe(2)
  expect(streakGoalFor(null, 5)).toBe(5)
})

test('body weight "vs last week" uses last week only, as shown', () => {
  const D = 86_400_000
  const show = (kg: number) => Math.round(kg * 10) / 10
  expect(
    weekChange(
      [
        { at: 0, kg: 80 },
        { at: 90 * D, kg: 75 },
      ],
      show,
    ),
  ).toBeNull() // months ago
  expect(
    weekChange(
      [
        { at: 0, kg: 80 },
        { at: 7 * D, kg: 79.5 },
      ],
      show,
    ),
  ).toBe(-0.5)
  expect(
    weekChange(
      [
        { at: 0, kg: 80.02 },
        { at: 7 * D, kg: 79.98 },
      ],
      show,
    ),
  ).toBe(0) // not −0
  expect(weekChange([], show)).toBeNull()
})

test('under-18s get no estimated-1RM PRs (ADR-010), only weight and reps at a weight', () => {
  const prior = [{ kg: 40, reps: 8, sec: null }]
  expect(detectPR({ kg: 40, reps: 9, sec: null }, 'weight', prior)?.kind).toBe('e1rm')
  expect(
    detectPR({ kg: 40, reps: 9, sec: null }, 'weight', prior, { noEstimate: true })?.kind,
  ).toBe('reps_at_weight')
  expect(
    detectPR({ kg: 42.5, reps: 8, sec: null }, 'weight', prior, { noEstimate: true })?.kind,
  ).toBe('weight')
})

test('a pause never costs a kept week: paused weeks that met the goal still count', () => {
  const MON = weekStart(Date.UTC(2026, 10, 4, 12)) + 10 * 3_600_000
  const sessions = [-2, -1, 0].flatMap((w) => [0, 1, 2].map((d) => addDays(MON, w * 7 + d)))
  const paused = new Set([weekKey(addDays(MON, -7))]) // the kept middle week was paused
  expect(streak({ sessions, goal: 3, paused, now: addDays(MON, 7) }).current).toBe(3)
  // A paused week that missed the goal is still just skipped.
  const missed = sessions.filter((t) => weekStart(t) !== weekStart(addDays(MON, -7)))
  expect(streak({ sessions: missed, goal: 3, paused, now: addDays(MON, 7) }).current).toBe(2)
})

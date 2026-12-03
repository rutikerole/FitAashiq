// @vitest-environment node
import { expect, test } from 'vitest'
import { historyMonths, sessionVolumes } from './historyMonths.ts'

const at = (y: number, m: number, d: number) => new Date(y, m, d, 18).getTime()

test('months newest first, by local month; totals wait for the sets', () => {
  const done = [
    { id: 'c', startedAt: at(2026, 10, 30) },
    { id: 'b', startedAt: at(2026, 10, 1) },
    { id: 'a', startedAt: at(2026, 9, 31) },
  ]
  const loading = historyMonths(done, null)
  expect(loading.map((m) => [m.key, m.sessions.map((s) => s.id), m.kg])).toEqual([
    ['2026-11', ['c', 'b'], null],
    ['2026-10', ['a'], null],
  ])
  const volumes = sessionVolumes(
    new Map([
      [
        'squat',
        [
          { sessionId: 'a', at: 0, sets: [{ kg: 100, reps: 5, sec: null }] },
          { sessionId: 'b', at: 0, sets: [{ kg: 100, reps: 0, sec: null }] }, // a failed rep: nothing
        ],
      ],
      [
        'pushup',
        [
          { sessionId: 'c', at: 0, sets: [{ kg: null, reps: 20, sec: null }] },
          { sessionId: 'b', at: 0, sets: [{ kg: 10, reps: 10, sec: null }] },
        ],
      ],
    ]),
  )
  const months = historyMonths(done, volumes)
  expect(months.map((m) => [m.key, m.kg, m.reps])).toEqual([
    ['2026-11', 100, 30], // 10 × 10; the bodyweight reps count as reps, not kg
    ['2026-10', 500, 5],
  ])
})

test('a month is never split, whatever order the sessions come in', () => {
  const done = [
    { id: 'x', startedAt: at(2026, 10, 2) },
    { id: 'y', startedAt: at(2025, 10, 2) },
    { id: 'z', startedAt: at(2026, 10, 20) },
  ]
  const months = historyMonths(done, null)
  expect(months.map((m) => [m.key, m.sessions.length])).toEqual([
    ['2026-11', 2],
    ['2025-11', 1],
  ])
})

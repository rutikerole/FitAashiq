// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { addDays, weekStart } from '../dates.ts'
import { recordsBySession, rishta } from '../engine/rishta.ts'
import { funEquivalent } from '../fun/equivalents.ts'
import { buildCalendar } from './calendar.ts'
import { digest, type LoggedSet } from './digest.ts'
import { streak } from './streak.ts'
import {
  enoughHistory,
  GHOSTED_BELOW,
  levelAt,
  MIN_WEEKS,
  rollingWindow,
  weeksSoFar,
  wrapped,
  wrappedWindows,
  yearWindow,
  type WrappedInput,
  type WrappedSession,
} from './wrapped.ts'

const at = (y: number, m: number, d: number, h = 7) => new Date(y, m, d, h).getTime()

interface Built {
  sessions: WrappedSession[]
  sets: (LoggedSet & { doneAt: number; id: string })[]
}

/**
 * A history: three workouts a week (Mon, Wed, Fri) from `from` for `weeks` weeks. Squat on
 * every one, getting heavier each week; bench on Mon and Fri; a calf raise only now and then.
 */
function history(from: number, weeks: number, skip: (week: number) => boolean = () => false) {
  const out: Built = { sessions: [], sets: [] }
  let n = 0
  for (let w = 0; w < weeks; w++) {
    if (skip(w)) continue
    for (const day of [0, 2, 4]) {
      const start = addDays(weekStart(from), 7 * w + day) + 7 * 3_600_000
      const id = `s${String(n++).padStart(4, '0')}`
      out.sessions.push({ id, startedAt: start, endedAt: start + 3_600_000, planId: 'p' })
      const add = (exerciseId: string, kg: number | null, reps: number, k: number) => {
        out.sets.push({
          id: `${id}-${exerciseId}-${String(k)}`,
          sessionId: id,
          exerciseId,
          kg,
          reps,
          sec: null,
          kind: 'work',
          doneAt: start + (k + 1) * 60_000,
        })
      }
      for (let k = 0; k < 3; k++) add('barbell-back-squat', 60 + w * 2.5, 5, k)
      if (day !== 2) for (let k = 0; k < 3; k++) add('barbell-bench-press', 40 + w, 8, 10 + k)
      if (w % 10 === 0 && day === 0) add('seated-calf-raise', 30, 12, 20)
    }
  }
  return out
}

const TARGETS = { quads: 10, chest_mid: 8, calves: 6 } as const

function input(h: Built, win = yearWindow(2025), extra: Partial<WrappedInput> = {}): WrappedInput {
  const records = recordsBySession(h.sessions, h.sets, () => false)
  const r = rishta({
    sessions: h.sessions,
    sets: h.sets,
    goal: 3,
    paused: new Set(),
    noEstimate: () => false,
    now: at(2026, 11, 3),
    records,
  })
  return {
    window: win,
    sessions: h.sessions,
    sets: h.sets,
    records,
    reachedAt: r.reachedAt,
    goal: 3,
    paused: new Set(),
    targets: TARGETS,
    noEstimate: false,
    units: 'metric',
    ...extra,
  }
}

// 2024-12-02 (a Monday) for 70 weeks: all of 2025 and a little either side.
const BIG = history(at(2024, 11, 2), 70)

describe('wrapped: every number is the one the app already shows', () => {
  const w = wrapped(input(BIG))
  const inYear = BIG.sessions.filter(
    (s) => s.startedAt >= at(2025, 0, 1, 0) && s.startedAt < at(2026, 0, 1, 0),
  )

  test('totals are digest() of the window’s sessions, nothing outside it', () => {
    const ids = new Set(inYear.map((s) => s.id))
    expect(w.totals).toEqual(
      digest(
        inYear,
        BIG.sets.filter((s) => ids.has(s.sessionId)),
      ).lifetime,
    )
    expect(w.totals.workouts).toBe(inYear.length)
    expect(w.totals.workouts).toBeLessThan(BIG.sessions.length)
  })

  test('the calendar is the Ishq Calendar’s model, and the best run is its streak rule', () => {
    expect(w.activeDays).toBe(inYear.length)
    expect(w.calendar.dates).toBe(inYear.length)
    const sessions = inYear.map((s) => s.startedAt)
    expect(w.bestRun).toBe(
      streak({ sessions, goal: 3, paused: new Set(), now: at(2025, 11, 31, 12) }).best,
    )
    // 2025 opens and closes on a Wednesday: those two part-weeks miss the goal of 3, which
    // leaves the 51 whole weeks between them.
    expect(w.bestRun).toBe(51)
    const days = new Map([...digest(inYear, BIG.sets).days].filter(([k]) => k.startsWith('2025')))
    expect(w.calendar.typical).toBe(
      buildCalendar({ days, now: at(2025, 11, 31), paused: new Set(), goal: 3, weeks: 53 }).typical,
    )
  })

  test('Pehli mohabbat is the lift on the most dates', () => {
    expect(w.firstLove).toEqual({ exerciseId: 'barbell-back-squat', dates: inYear.length })
  })

  test('the heaviest day is the biggest summary Volume, told in that summary’s own words', () => {
    // Squat and bench both grow every week, so the last Monday or Friday of 2025 is heaviest.
    const h = w.heaviest
    expect(h).not.toBeNull()
    if (!h) return
    const vol = (id: string) =>
      BIG.sets
        .filter((s) => s.sessionId === id)
        .reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0)
    for (const s of inYear) expect(vol(s.id)).toBeLessThanOrEqual(h.kg)
    expect(h.kg).toBe(vol(h.sessionId))
    expect(new Date(h.at).getFullYear()).toBe(2025)
    expect(h.equivalent).toEqual(
      funEquivalent({ kg: h.kg, reps: h.reps, sec: h.sec }, { seed: h.sessionId, units: 'metric' }),
    )
  })

  test('the most loyal month has the most dates; the earlier wins a tie', () => {
    expect(w.months).toHaveLength(12)
    expect(w.months.reduce((a, m) => a + m.dates, 0)).toBe(inYear.length)
    const most = Math.max(...w.months.map((m) => m.dates))
    expect(w.loyalMonth?.dates).toBe(most)
    expect(w.loyalMonth?.key).toBe(w.months.find((m) => m.dates === most)?.key)
  })

  test('records are counted as each summary listed them, and the best is the wall’s top', () => {
    const records = recordsBySession(BIG.sessions, BIG.sets, () => false)
    const want = inYear.reduce((a, s) => a + (records.get(s.id)?.length ?? 0), 0)
    expect(w.records).toBe(want)
    expect(w.records).toBeGreaterThan(50)
    // A compound lift by estimated 1RM: the squat outranks the bench.
    expect(w.bestRecord?.exerciseId).toBe('barbell-back-squat')
    expect(new Date(w.bestRecord?.bestAt ?? 0).getFullYear()).toBe(2025)
  })

  test('calves the plan asks for and that were barely trained are gently ghosted', () => {
    expect(w.ghosted?.group).toBe('calves')
    expect(w.ghosted?.share).toBeLessThan(GHOSTED_BELOW)
    expect(w.loved?.group).not.toBe('calves')
    // The map shows each region's average week against its target, as the weekly map does.
    expect(w.heat.quads).toBeGreaterThan(w.heat.calves ?? 0)
  })

  test('nothing is ghosted when every trained group got its share', () => {
    const even = wrapped(input(BIG, yearWindow(2025), { targets: { quads: 1, chest_mid: 1 } }))
    expect(even.ghosted).toBeNull()
  })

  test('the Rishta levels are read off its ladder at the window’s two ends', () => {
    const inp = input(BIG)
    expect(w.rishta.from).toBe(levelAt(inp.reachedAt, at(2025, 0, 1, 0)))
    expect(w.rishta.to).toBe(levelAt(inp.reachedAt, at(2026, 0, 1, 0)))
    expect(w.rishta.to).toBeGreaterThan(w.rishta.from)
  })

  test('the same history in any order is the same year', () => {
    const shuffled: Built = {
      sessions: [...BIG.sessions].reverse(),
      sets: [...BIG.sets].reverse(),
    }
    expect(wrapped(input(shuffled))).toEqual(w)
  })
})

describe('the window', () => {
  test('the last 365 days run from 364 days ago to the end of today', () => {
    const now = at(2026, 11, 3, 18)
    const r = rollingWindow(now)
    expect(r.end).toBe(at(2026, 11, 4, 0))
    expect(r.start).toBe(at(2025, 11, 4, 0))
    expect(r.kind).toBe('rolling')
  })

  test('a calendar year is offered once it has ended and held eight weeks; in January it leads', () => {
    expect(wrappedWindows(null, at(2026, 11, 3)).map((x) => x.key)).toEqual(['rolling-2026-12-03'])
    // Started in 2025 with only 4 weeks before it ended: not offered.
    expect(wrappedWindows(at(2025, 11, 1), at(2026, 11, 3)).map((x) => x.kind)).toEqual(['rolling'])
    expect(wrappedWindows(at(2025, 9, 1), at(2026, 11, 3)).map((x) => x.key)).toEqual([
      'rolling-2026-12-03',
      '2025',
    ])
    expect(wrappedWindows(at(2025, 9, 1), at(2026, 0, 5)).map((x) => x.key)).toEqual([
      '2025',
      'rolling-2026-01-05',
    ])
  })

  test('fewer than eight weeks of history is a teaser, counted in whole weeks', () => {
    const now = at(2026, 11, 3, 9)
    expect(enoughHistory(null, now)).toBe(false)
    expect(enoughHistory(addDays(now, -(MIN_WEEKS * 7 - 1)), now)).toBe(false)
    expect(enoughHistory(addDays(now, -MIN_WEEKS * 7), now)).toBe(true)
    expect(weeksSoFar(addDays(now, -20), now)).toBe(2)
    expect(weeksSoFar(null, now)).toBe(0)
  })

  test('a window with no workouts is empty, not broken', () => {
    const w = wrapped(input(BIG, yearWindow(2020)))
    expect(w.totals.workouts).toBe(0)
    expect(w.firstLove).toBeNull()
    expect(w.heaviest).toBeNull()
    expect(w.loyalMonth).toBeNull()
    expect(w.ghosted).toBeNull()
    expect(w.bestRecord).toBeNull()
  })
})

describe('bodyweight training', () => {
  const bw: Built = { sessions: [], sets: [] }
  for (let i = 0; i < 40; i++) {
    const start = at(2025, 1, 1 + i * 3)
    const id = `b${String(i).padStart(3, '0')}`
    bw.sessions.push({ id, startedAt: start, endedAt: start + 1_800_000, planId: 'p' })
    bw.sets.push({
      id: `${id}-1`,
      sessionId: id,
      exerciseId: 'push-up',
      kg: null,
      reps: 10 + (i % 7) * 3,
      sec: null,
      kind: 'work',
      doneAt: start + 60_000,
    })
  }
  const w = wrapped(input(bw))

  test('the heaviest day is the one with the most reps, in its summary’s cricket words', () => {
    expect(w.totals.kg).toBe(0)
    expect(w.heaviest?.reps).toBe(28)
    expect(w.heaviest?.equivalent?.kind).toBe('overs')
  })

  test('first love still counts dates', () => {
    expect(w.firstLove).toEqual({ exerciseId: 'push-up', dates: 40 })
  })
})

test('levelAt: level 1 before anything, then the highest reached by that moment', () => {
  const reached = [null, 100, 200, null, null, null, null]
  expect(levelAt(reached, 50)).toBe(1)
  expect(levelAt(reached, 150)).toBe(2)
  expect(levelAt(reached, 201)).toBe(3)
})

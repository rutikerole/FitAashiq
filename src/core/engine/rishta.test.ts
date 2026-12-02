// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { addDays, weekKey } from '../dates.ts'
import { detectPR } from '../stats/pr.ts'
import { exercise, hasExercise } from './candidates.ts'
import {
  LEVELS,
  MAX_LEVEL,
  RULES,
  levelFor,
  recordsBySession,
  rishta,
  type HistorySession,
  type HistorySet,
  type RishtaInput,
} from './rishta.ts'

// Monday 5 January 2026, 6 pm local: weeks are local, so the fixtures are too.
const MON = new Date(2026, 0, 5, 18).getTime()
const DAY = 86_400_000
const BENCH = 'barbell-bench-press' // load: weight
const PUSHUP = 'push-up' // load: reps
const HANG = 'dead-hang' // load: time
const SQUAT = 'barbell-back-squat'
const ROW = 'barbell-row'

let ids = 0
function session(at: number, planId = 'p'): HistorySession {
  ids += 1
  return { id: `s${String(ids)}`, startedAt: at, planId }
}
function set(
  s: HistorySession,
  exerciseId: string,
  kg: number | null,
  reps: number | null,
  extra: Partial<HistorySet> = {},
): HistorySet {
  return {
    sessionId: s.id,
    exerciseId,
    kind: 'work',
    kg,
    reps,
    sec: null,
    doneAt: s.startedAt + 60_000,
    ...extra,
  }
}

function run(partial: Partial<RishtaInput>) {
  return rishta({
    sessions: [],
    sets: [],
    goal: 3,
    paused: new Set(),
    noEstimate: () => false,
    now: MON,
    ...partial,
  })
}
const pts = (r: ReturnType<typeof rishta>, id: string) =>
  r.breakdown.find((b) => b.id === id)?.count ?? -1

/** `weeks` weeks of `perWeek` sessions (Mon, Wed, Fri…), each a little heavier on the bench. */
function regular(weeks: number, perWeek: number, records: boolean) {
  const sessions: HistorySession[] = []
  const sets: HistorySet[] = []
  let kg = 40
  for (let w = 0; w < weeks; w++)
    for (let d = 0; d < perWeek; d++) {
      const s = session(addDays(MON, w * 7 + d * 2))
      sessions.push(s)
      sets.push(set(s, BENCH, kg, 8))
      if (records) kg += 1
    }
  const last = sessions[sessions.length - 1]
  return { sessions, sets, now: (last?.startedAt ?? MON) + 3_600_000 }
}

describe('levels', () => {
  test('seven levels, rising, from Crush to Saat Janam', () => {
    expect(LEVELS.map((l) => l.name)).toEqual([
      'Crush',
      'Pehli Date',
      'Dating',
      'Committed',
      'Sagaai',
      'Shaadi',
      'Saat Janam',
    ])
    expect(MAX_LEVEL).toBe(7)
    for (let i = 1; i < LEVELS.length; i++)
      expect(LEVELS[i]?.min).toBeGreaterThan(LEVELS[i - 1]?.min ?? Infinity)
  })

  test.each(LEVELS.flatMap((l) => [[l.min, l.level] as const, [l.min - 1, l.level - 1] as const]))(
    'boundary: %i pyaar is level %i',
    (points, level) => {
      if (points < 0) return
      expect(levelFor(points).level).toBe(level)
    },
  )
})

describe('a brand-new user', () => {
  test('is a Crush with 0 pyaar, 10 to Pehli Date, and an all-zero breakdown', () => {
    const r = run({})
    expect(r).toMatchObject({ level: 1, name: 'Crush', points: 0, toNext: 10, progress: 0 })
    expect(r.next?.name).toBe('Pehli Date')
    expect(r.breakdown.map((b) => [b.id, b.count, b.points])).toEqual(
      RULES.map((rule) => [rule.id, 0, 0]),
    )
    expect(r.reachedAt.every((t) => t === null)).toBe(true)
  })
})

describe('rules', () => {
  test('+10 every finished workout: the first one is Pehli Date', () => {
    const s = session(MON)
    const r = run({ sessions: [s], sets: [set(s, BENCH, 40, 8)] })
    expect(pts(r, 'workout')).toBe(1)
    expect(r).toMatchObject({ level: 2, name: 'Pehli Date', points: 10 })
    expect(r.reachedAt[1]).toBe(MON)
  })

  test('+25 a week once the weekly goal is met, once per week, the current week included', () => {
    const a = [0, 1].map((d) => session(addDays(MON, d)))
    expect(pts(run({ sessions: a, now: addDays(MON, 2) }), 'week_goal')).toBe(0)
    const b = [0, 1, 2].map((d) => session(addDays(MON, d)))
    const kept = run({ sessions: b, now: addDays(MON, 2) })
    expect(pts(kept, 'week_goal')).toBe(1)
    expect(kept.points).toBe(30 + 25)
    const c = [0, 1, 2, 3, 4].map((d) => session(addDays(MON, d)))
    expect(pts(run({ sessions: c, now: addDays(MON, 4) }), 'week_goal')).toBe(1)
    // Two sessions on Sunday and Monday are two different weeks.
    const split = [session(addDays(MON, 6)), session(addDays(MON, 7))]
    expect(pts(run({ sessions: split, goal: 2, now: addDays(MON, 7) }), 'week_goal')).toBe(0)
  })

  test('a goal below 1 is treated as 1', () => {
    expect(pts(run({ sessions: [session(MON)], goal: 0 }), 'week_goal')).toBe(1)
  })

  test('+15 a new record: the first log is a baseline, a heavier one is a record', () => {
    const s1 = session(MON)
    const s2 = session(addDays(MON, 2))
    const s3 = session(addDays(MON, 4))
    const r = run({
      sessions: [s1, s2, s3],
      sets: [set(s1, BENCH, 40, 8), set(s2, BENCH, 42.5, 8), set(s3, BENCH, 42.5, 8)],
      now: addDays(MON, 4),
    })
    expect(pts(r, 'record')).toBe(1)
    expect(r.breakdown.find((b) => b.id === 'record')?.points).toBe(15)
  })

  test('records count at most 2 per workout', () => {
    const s1 = session(MON)
    const s2 = session(addDays(MON, 2))
    const sets = [
      set(s1, BENCH, 40, 8),
      set(s1, SQUAT, 60, 8),
      set(s1, ROW, 40, 8),
      set(s2, BENCH, 45, 8),
      set(s2, SQUAT, 65, 8),
      set(s2, ROW, 45, 8),
    ]
    expect(recordsBySession([s1, s2], sets, () => false).get(s2.id)).toHaveLength(3)
    expect(pts(run({ sessions: [s1, s2], sets, now: addDays(MON, 2) }), 'record')).toBe(2)
  })

  test('warm-ups, unfinished sessions and unknown exercises never make records', () => {
    const s1 = session(MON)
    const s2 = session(addDays(MON, 2))
    const r = run({
      sessions: [s1, s2],
      sets: [
        set(s1, BENCH, 40, 8),
        set(s2, BENCH, 80, 8, { kind: 'warmup' }),
        { ...set(s2, BENCH, 90, 8), sessionId: 'active-one' },
        set(s1, 'gone-exercise', 10, 8),
        set(s2, 'gone-exercise', 20, 8),
      ],
      now: addDays(MON, 2),
    })
    expect(pts(r, 'record')).toBe(0)
  })

  test('youth plans: a better estimated 1RM alone is not a record (ADR-010)', () => {
    const s1 = session(MON, 'teen')
    const s2 = session(addDays(MON, 2), 'teen')
    // 40 × 10 beats the best estimate (20 × 5; 12 reps is past the estimate's range) but not
    // the weight (40) or the reps at 40 kg (12): only the estimate says "record".
    const sets = [set(s1, BENCH, 40, 12), set(s1, BENCH, 20, 5), set(s2, BENCH, 40, 10)]
    expect(pts(run({ sessions: [s1, s2], sets, now: addDays(MON, 2) }), 'record')).toBe(1)
    const teen = run({
      sessions: [s1, s2],
      sets,
      noEstimate: (id) => id === 'teen',
      now: addDays(MON, 2),
    })
    expect(pts(teen, 'record')).toBe(0)
  })

  test('+20 a comeback after 14 days or more; 13 days is not one', () => {
    const a = [session(MON), session(addDays(MON, 13))]
    expect(pts(run({ sessions: a, now: addDays(MON, 13) }), 'comeback')).toBe(0)
    const b = [session(MON), session(addDays(MON, 14))]
    const r = run({ sessions: b, now: addDays(MON, 14) })
    expect(pts(r, 'comeback')).toBe(1)
    expect(r.points).toBe(2 * 10 + 20) // two workouts and the comeback (goal 3: no week kept)
  })

  test('+50 every 4 weeks in a row with the goal met', () => {
    const { sessions, now } = regular(8, 3, false)
    const r = run({ sessions, now })
    expect(pts(r, 'week_goal')).toBe(8)
    expect(pts(r, 'streak')).toBe(2)
    expect(pts(run({ sessions: regular(7, 3, false).sessions, now }), 'streak')).toBe(1)
  })

  test('a missed week resets the run; a paused one that missed is skipped (ADR-009)', () => {
    const weeks = [0, 1, 2, 4, 5] // week 3 missed
    const sessions = weeks.flatMap((w) => [0, 2, 4].map((d) => session(addDays(MON, w * 7 + d))))
    const now = addDays(MON, 5 * 7 + 4)
    expect(pts(run({ sessions, now }), 'streak')).toBe(0)
    const paused = new Set([weekKey(addDays(MON, 3 * 7))])
    expect(pts(run({ sessions, paused, now }), 'streak')).toBe(1)
  })

  test('the current week, not yet kept, does not break the run', () => {
    const sessions = [0, 1, 2, 3].flatMap((w) =>
      [0, 2, 4].map((d) => session(addDays(MON, w * 7 + d))),
    )
    const r = run({ sessions, now: addDays(MON, 4 * 7 + 1) })
    expect(pts(r, 'streak')).toBe(1)
  })
})

describe('the result', () => {
  test('points, toNext and progress agree with the level table', () => {
    const { sessions, sets, now } = regular(3, 3, true)
    const r = run({ sessions, sets, now })
    const sum = r.breakdown.reduce((n, b) => n + b.points, 0)
    expect(r.points).toBe(sum)
    const cur = levelFor(sum)
    const next = LEVELS[cur.level]
    expect(r.level).toBe(cur.level)
    expect(r.toNext).toBe((next?.min ?? 0) - sum)
    expect(r.progress).toBeCloseTo((sum - cur.min) / ((next?.min ?? 0) - cur.min))
  })

  test('at the top there is nothing left: toNext null, progress 1', () => {
    const { sessions, sets, now } = regular(60, 4, true)
    const r = run({ sessions, sets, now })
    expect(r).toMatchObject({ level: 7, name: 'Saat Janam', toNext: null, next: null, progress: 1 })
    expect(r.reachedAt.slice(1).every((t) => t !== null)).toBe(true)
  })

  test('levels are reached in order, each when its points were crossed', () => {
    const { sessions, sets, now } = regular(30, 3, true)
    const r = run({ sessions, sets, now })
    const reached = r.reachedAt.filter((t): t is number => t !== null)
    expect(reached).toEqual([...reached].sort((a, b) => a - b))
    // Reaching a level earlier would need fewer points: replaying up to just before it can't.
    for (const [i, at] of r.reachedAt.entries()) {
      if (at === null) continue
      const before = run({
        sessions: sessions.filter((s) => s.startedAt < at),
        sets,
        now: at - 1,
      })
      expect(before.level).toBeLessThan(i + 1)
    }
  })

  test('deterministic: the order of the input never matters', () => {
    const { sessions, sets, now } = regular(10, 3, true)
    const a = run({ sessions, sets, now })
    const b = run({ sessions: [...sessions].reverse(), sets: [...sets].reverse(), now })
    expect(b).toEqual(a)
  })
})

describe('pacing', () => {
  test('a year of regular training (3 a week, goal kept, a record a workout) is Saat Janam', () => {
    const at = (weeks: number) => {
      const { sessions, sets, now } = regular(weeks, 3, true)
      return run({ sessions, sets, now })
    }
    expect(at(1).level).toBe(2)
    expect(at(2).level).toBe(3)
    expect(at(6).level).toBe(4)
    expect(at(39).level).toBe(6) // nine months: not yet
    expect(at(52).level).toBe(7)
  })

  test('showing up alone gets there too, more slowly (about 18 months)', () => {
    const at = (weeks: number) => {
      const { sessions, now } = regular(weeks, 3, false)
      return run({ sessions, now })
    }
    expect(at(52).level).toBe(6)
    expect(at(80).level).toBe(7)
  })
})

/** What the workout summary lists under "Naye records", computed the slow, obvious way. */
function naiveRecords(
  sessions: readonly HistorySession[],
  sets: readonly HistorySet[],
  noEstimate: (planId: string) => boolean,
) {
  const done = new Set(sessions.map((s) => s.id))
  const work = sets.filter((s) => s.kind === 'work' && done.has(s.sessionId))
  const out = new Map<string, string[]>()
  for (const s of sessions) {
    const mine = work.filter((x) => x.sessionId === s.id).sort((a, b) => a.doneAt - b.doneAt)
    const hits: string[] = []
    for (const id of new Set(mine.map((x) => x.exerciseId))) {
      if (!hasExercise(id)) continue
      const earlier = work.filter(
        (p) => p.exerciseId === id && p.sessionId !== s.id && p.doneAt < s.startedAt,
      )
      if (
        mine.some(
          (x) =>
            x.exerciseId === id &&
            detectPR(x, exercise(id).load, earlier, { noEstimate: noEstimate(s.planId) }) !== null,
        )
      )
        hits.push(id)
    }
    if (hits.length > 0) out.set(s.id, hits)
  }
  return out
}

test('records match the workout summary exactly, set for set (property)', () => {
  const value = (max: number) => fc.option(fc.integer({ min: 0, max }), { nil: null })
  const arb = fc.array(
    fc.record({
      day: fc.integer({ min: 0, max: 60 }),
      youth: fc.boolean(),
      sets: fc.array(
        fc.record({
          ex: fc.constantFrom(BENCH, PUSHUP, HANG, SQUAT),
          kg: fc.option(fc.constantFrom(0, 2.5, 20, 20.01, 40, 42.5, 60, 100), { nil: null }),
          reps: value(16),
          sec: value(90),
          // Mostly during the workout; sometimes logged "before" it started (a clock change).
          offset: fc.integer({ min: -3 * DAY, max: 2 * 3_600_000 }),
          warmup: fc.boolean(),
        }),
        { maxLength: 6 },
      ),
    }),
    { maxLength: 12 },
  )
  fc.assert(
    fc.property(arb, (plan) => {
      const sessions: HistorySession[] = []
      const sets: HistorySet[] = []
      plan.forEach((p, i) => {
        const s = { id: `x${String(i)}`, startedAt: MON + p.day * DAY, planId: p.youth ? 'y' : 'a' }
        sessions.push(s)
        for (const x of p.sets)
          sets.push({
            sessionId: s.id,
            exerciseId: x.ex,
            kind: x.warmup ? 'warmup' : 'work',
            kg: x.kg,
            reps: x.reps,
            sec: x.sec,
            doneAt: s.startedAt + x.offset,
          })
      })
      const youth = (id: string) => id === 'y'
      const fast = recordsBySession(sessions, sets, youth)
      const slow = naiveRecords(sessions, sets, youth)
      const norm = (m: Map<string, string[]>) =>
        [...m].map(([k, v]) => [k, [...v].sort()] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1))
      expect(norm(fast)).toEqual(norm(slow))
    }),
    { numRuns: 400 },
  )
})

describe('each past week keeps the goal it had (a rebuilt plan takes nothing back)', () => {
  /** `weeks` weeks of `perWeek` sessions on plan `planId`, from week `from`. */
  function on(planId: string, from: number, weeks: number, perWeek: number) {
    const out: HistorySession[] = []
    for (let w = from; w < from + weeks; w++)
      for (let d = 0; d < perWeek; d++) out.push(session(addDays(MON, w * 7 + d * 2), planId))
    return out
  }
  const goals: Record<string, number> = { p2: 2, p3: 3, p4: 4 }
  const planGoal = (id: string) => goals[id]

  test('rebuilt from 3 to 4 days: 26 kept weeks stay kept, and the level stays Sagaai', () => {
    const sessions = on('p3', 0, 26, 3)
    const now = addDays(MON, 26 * 7)
    const before = run({ sessions, goal: 3, planGoal, now })
    const after = run({ sessions, goal: 4, planGoal, now })
    expect(before.name).toBe('Sagaai')
    expect(after).toMatchObject({ level: before.level, points: before.points })
    expect(pts(after, 'week_goal')).toBe(26)
    expect(pts(after, 'streak')).toBe(6)
    // The sheet says why: those weeks were judged by the old plan's goal.
    const how = after.breakdown.find((b) => b.id === 'week_goal')?.how
    expect(how).toContain("26 weeks were kept on an earlier plan's lower goal.")
    expect(before.breakdown.find((b) => b.id === 'week_goal')?.how).not.toContain('earlier plan')
  })

  test('weeks on the new plan need its goal; a mid-week rebuild takes the lower one', () => {
    // Two weeks at 3 on the old plan, then one at 3 on the new 4-day plan: not kept.
    const sessions = [...on('p3', 0, 2, 3), ...on('p4', 2, 1, 3)]
    const r = run({ sessions, goal: 4, planGoal, now: addDays(MON, 20) })
    expect(pts(r, 'week_goal')).toBe(2)
    // Rebuilt on Wednesday: Monday's workout was on the 3-day plan, so 3 keep that week.
    const mixed = [
      session(MON, 'p3'),
      session(addDays(MON, 2), 'p4'),
      session(addDays(MON, 4), 'p4'),
    ]
    expect(
      pts(run({ sessions: mixed, goal: 4, planGoal, now: addDays(MON, 5) }), 'week_goal'),
    ).toBe(1)
  })

  test('rebuilt from 4 to 3 days: no kept week is lost, and the new goal still applies', () => {
    const sessions = on('p4', 0, 12, 4)
    const now = addDays(MON, 12 * 7)
    const before = run({ sessions, goal: 4, planGoal, now })
    const after = run({ sessions, goal: 3, planGoal, now })
    expect(pts(after, 'week_goal')).toBe(12)
    expect(after.points).toBeGreaterThanOrEqual(before.points)
    // An earlier week is never judged above today's goal.
    const three = run({ sessions: on('p4', 0, 4, 3), goal: 3, planGoal, now: addDays(MON, 28) })
    expect(pts(three, 'week_goal')).toBe(4)
  })

  test('a weekly goal set in settings: never more than each week’s own plan asked', () => {
    // Two weeks at 2 on a 2-day plan, then a 4-day plan with the goal set to 3 in settings.
    const sessions = [...on('p2', 0, 2, 2), ...on('p4', 2, 2, 3)]
    const r = run({ sessions, goal: 3, planGoal, now: addDays(MON, 27) })
    expect(pts(r, 'week_goal')).toBe(4)
    expect(r.breakdown.find((b) => b.id === 'week_goal')?.how).toContain(
      "2 weeks were kept on an earlier plan's lower goal.",
    )
    // The goal raised from 2 to 3 on the same plan: its history isn't stored, so today's goal
    // judges those weeks (the documented limit). Lowering it again brings them back.
    const same = on('p4', 0, 3, 2)
    expect(
      pts(run({ sessions: same, goal: 3, planGoal, now: addDays(MON, 20) }), 'week_goal'),
    ).toBe(0)
    expect(
      pts(run({ sessions: same, goal: 2, planGoal, now: addDays(MON, 20) }), 'week_goal'),
    ).toBe(3)
  })

  test('a plan that is not known (deleted, or no plans given) is judged by today’s goal', () => {
    const sessions = on('gone', 0, 2, 3)
    expect(pts(run({ sessions, goal: 4, planGoal, now: addDays(MON, 14) }), 'week_goal')).toBe(0)
    expect(pts(run({ sessions, goal: 3, now: addDays(MON, 14) }), 'week_goal')).toBe(2)
  })
})

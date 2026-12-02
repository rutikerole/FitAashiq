// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { addDays } from '../dates.ts'
import { FUN_OBJECTS } from '../fun/equivalents.ts'
import type { HistorySet } from './rishta.ts'
import {
  yaadein,
  type Badge,
  type BadgeId,
  type YaadeinInput,
  type YaadeinSession,
} from './yaadein.ts'

// Monday 5 January 2026, 6 pm local.
const MON = new Date(2026, 0, 5, 18).getTime()
const BENCH = 'barbell-bench-press'

let ids = 0
function session(at: number, extra: Partial<YaadeinSession> = {}): YaadeinSession {
  ids += 1
  return {
    id: `s${String(ids)}`,
    startedAt: at,
    planId: 'p',
    deload: false,
    atHome: null,
    ...extra,
  }
}
function sets(s: YaadeinSession, n: number, exerciseId = BENCH, kg: number | null = 40, reps = 8) {
  return Array.from({ length: n }, (_, i): HistorySet => ({
    sessionId: s.id,
    exerciseId,
    kind: 'work',
    kg,
    reps,
    sec: null,
    doneAt: s.startedAt + i,
  }))
}
function badges(partial: Partial<YaadeinInput>): Map<BadgeId, Badge> {
  const list = yaadein({
    sessions: [],
    sets: [],
    records: new Map(),
    goal: 3,
    paused: new Set(),
    sex: 'unspecified',
    homeKit: false,
    now: MON,
    ...partial,
  })
  return new Map(list.map((b) => [b.id, b]))
}
const daily = (n: number, extra: Partial<YaadeinSession> = {}) =>
  Array.from({ length: n }, (_, i) => session(addDays(MON, i), extra))
const unlocked = (m: Map<BadgeId, Badge>, id: BadgeId) => m.get(id)?.unlockedAt ?? null

describe('the catalogue', () => {
  test('20–24 badges, each with its own name, line and hint', () => {
    const all = [...badges({}).values()]
    expect(all.length).toBeGreaterThanOrEqual(20)
    expect(all.length).toBeLessThanOrEqual(24)
    for (const key of ['id', 'name', 'line', 'hint'] as const)
      expect(new Set(all.map((b) => b[key])).size).toBe(all.length)
  })

  test('a brand-new user has every badge still to come, counting ones at zero', () => {
    for (const b of badges({}).values()) {
      expect(b.unlockedAt).toBeNull()
      if (b.progress) expect(b.progress.have).toBe(0)
    }
  })

  test('the order of the input never changes the result', () => {
    const s = daily(12)
    const x = s.flatMap((v) => sets(v, 3))
    const a = yaadein({
      sessions: s,
      sets: x,
      records: new Map([[s[3]?.id ?? '', [BENCH]]]),
      goal: 1,
      paused: new Set(),
      sex: 'male',
      homeKit: false,
      now: addDays(MON, 12),
    })
    const b = yaadein({
      sessions: [...s].reverse(),
      sets: [...x].reverse(),
      records: new Map([[s[3]?.id ?? '', [BENCH]]]),
      goal: 1,
      paused: new Set(),
      sex: 'male',
      homeKit: false,
      now: addDays(MON, 12),
    })
    expect(b).toEqual(a)
  })
})

describe('workouts', () => {
  test.each([
    ['pehla-pyaar', 1],
    ['das-mulaqatein', 10],
    ['half-century', 50],
    ['century', 100],
  ] as const)('%s unlocks on workout %i, not one before', (id, n) => {
    const s = daily(n)
    expect(unlocked(badges({ sessions: s.slice(0, n - 1) }), id)).toBeNull()
    const m = badges({ sessions: s })
    expect(unlocked(m, id)).toBe(s[n - 1]?.startedAt)
    expect(m.get(id)?.progress).toEqual({ have: n, need: n })
  })
})

describe('sets, reps and kilos', () => {
  test('Sau Sets: 100 working sets of finished workouts; warm-ups and others do not count', () => {
    const [a, b] = daily(2)
    if (!a || !b) throw new Error('fixture')
    const ninetyNine = [...sets(a, 60), ...sets(b, 39)]
    const warm = { ...sets(b, 1)[0], kind: 'warmup' as const } as HistorySet
    const stray = { ...sets(b, 1)[0], sessionId: 'active' } as HistorySet
    const m = badges({ sessions: [a, b], sets: [...ninetyNine, warm, stray] })
    expect(unlocked(m, 'sau-sets')).toBeNull()
    expect(m.get('sau-sets')?.progress).toEqual({ have: 99, need: 100 })
    const m2 = badges({ sessions: [a, b], sets: [...ninetyNine, ...sets(b, 1)] })
    expect(unlocked(m2, 'sau-sets')).toBe(b.startedAt)
  })

  test('Hazaar Sets at 1,000', () => {
    const s = daily(10)
    expect(
      unlocked(badges({ sessions: s, sets: s.flatMap((v) => sets(v, 99)) }), 'hazaar-sets'),
    ).toBeNull()
    expect(
      unlocked(badges({ sessions: s, sets: s.flatMap((v) => sets(v, 100)) }), 'hazaar-sets'),
    ).toBe(s[9]?.startedAt)
  })

  test('Das Hazaar Reps: 10,000 reps; empty reps add nothing', () => {
    const [a] = daily(1)
    if (!a) throw new Error('fixture')
    const just = sets(a, 1, BENCH, 40, 9_999)
    expect(unlocked(badges({ sessions: [a], sets: just }), 'das-hazaar-reps')).toBeNull()
    const more = [...just, ...sets(a, 1, BENCH, 40, 1), ...sets(a, 1, BENCH, 40, 0)]
    expect(unlocked(badges({ sessions: [a], sets: more }), 'das-hazaar-reps')).toBe(a.startedAt)
  })

  test('10 and 100 Tonne Club: weight × reps; bodyweight sets (no kg) add nothing', () => {
    const [a] = daily(1)
    if (!a) throw new Error('fixture')
    const almost = [...sets(a, 1, BENCH, 99.99, 100), ...sets(a, 3, 'push-up', null, 50)]
    const m = badges({ sessions: [a], sets: almost })
    expect(unlocked(m, 'das-tonne')).toBeNull()
    expect(m.get('das-tonne')?.progress).toEqual({ have: 9_999, need: 10_000 })
    expect(
      unlocked(badges({ sessions: [a], sets: sets(a, 1, BENCH, 100, 100) }), 'das-tonne'),
    ).toBe(a.startedAt)
    const heavy = sets(a, 10, BENCH, 100, 100)
    expect(unlocked(badges({ sessions: [a], sets: heavy }), 'sau-tonne')).toBe(a.startedAt)
    expect(unlocked(badges({ sessions: [a], sets: heavy.slice(1) }), 'sau-tonne')).toBeNull()
  })

  test('the kilo badges speak the person’s units; the target stays 10 and 100 tonnes', () => {
    const [a] = daily(1)
    if (!a) throw new Error('fixture')
    const half = sets(a, 1, BENCH, 50, 100) // 5,000 kg = 11,023 lb
    const metric = badges({ sessions: [a], sets: half })
    expect(metric.get('das-tonne')?.hint).toBe('Kul 10,000 kg uthao (weight × reps).')
    expect(metric.get('sau-tonne')?.hint).toBe('Kul 1,00,000 kg uthao (weight × reps).')
    expect(metric.get('das-tonne')?.progress).toEqual({ have: 5_000, need: 10_000 })
    const lb = badges({ sessions: [a], sets: half, units: 'imperial' })
    expect(lb.get('das-tonne')?.hint).toBe('Kul 22,046 lb uthao (weight × reps).')
    expect(lb.get('sau-tonne')?.hint).toBe('Kul 2,20,462 lb uthao (weight × reps).')
    expect(lb.get('das-tonne')?.progress).toEqual({ have: 11_023, need: 22_046 })
    expect(lb.get('sau-tonne')?.progress).toEqual({ have: 11_023, need: 220_462 })
    // A hair short of 10 tonnes never reads full, in either unit; reached, it is full.
    const almost = sets(a, 1, BENCH, 99.9999, 100)
    const short = badges({ sessions: [a], sets: almost, units: 'imperial' })
    expect(unlocked(short, 'das-tonne')).toBeNull()
    expect(short.get('das-tonne')?.progress).toEqual({ have: 22_045, need: 22_046 })
    const done = badges({ sessions: [a], sets: sets(a, 1, BENCH, 100, 100), units: 'imperial' })
    expect(done.get('das-tonne')?.progress).toEqual({ have: 22_046, need: 22_046 })
  })

  test('the 10 Tonne line agrees with the equivalents table: 2.5 elephants, “dhaai haathi”', () => {
    const elephant = FUN_OBJECTS.find((o) => o.id === 'elephant')
    expect(10_000 / (elephant?.kg ?? 0)).toBe(2.5)
    const line = badges({}).get('das-tonne')?.line ?? ''
    expect(line).toContain('Dhaai haathi')
    expect(line).not.toMatch(/\bDo haathi\b/)
  })
})

describe('records', () => {
  test('Pehla Record: the first workout with a record', () => {
    const s = daily(3)
    const m = badges({ sessions: s, records: new Map([[s[2]?.id ?? '', [BENCH]]]) })
    expect(unlocked(m, 'pehla-record')).toBe(s[2]?.startedAt)
    expect(unlocked(badges({ sessions: s }), 'pehla-record')).toBeNull()
  })

  test('Records Ki Baarish: 5 records in one calendar month, not across two', () => {
    // 29 Jan → 2 Feb: four in January, one in February.
    const s = [29, 30, 31, 32, 33].map((d) => session(new Date(2026, 0, d, 18).getTime()))
    const one = new Map(s.map((v) => [v.id, [BENCH]]))
    const m = badges({ sessions: s, records: one })
    expect(unlocked(m, 'records-ki-baarish')).toBeNull()
    expect(m.get('records-ki-baarish')?.progress).toEqual({ have: 3, need: 5 })
    // 1 + 3 + 1 in January: the fifth comes with the workout on the 31st.
    const three = [BENCH, 'barbell-back-squat', 'barbell-row']
    const two = new Map(s.map((v, i) => [v.id, i === 1 ? three : [BENCH]]))
    expect(unlocked(badges({ sessions: s, records: two }), 'records-ki-baarish')).toBe(
      s[2]?.startedAt,
    )
  })
})

describe('consistency', () => {
  test('Vaada Nibhaya: the first week the goal was met', () => {
    const s = daily(5)
    const m = badges({ sessions: s, goal: 3, now: addDays(MON, 5) })
    expect(unlocked(m, 'vaada-nibhaya')).toBe(s[2]?.startedAt)
    expect(unlocked(badges({ sessions: s.slice(0, 2), goal: 3 }), 'vaada-nibhaya')).toBeNull()
  })

  test('Mahina Bhar Saath at 4 kept weeks in a row, Teen Mahine at 12', () => {
    const weeks = (n: number) => Array.from({ length: n }, (_, w) => session(addDays(MON, 7 * w)))
    const three = badges({ sessions: weeks(3), goal: 1, now: addDays(MON, 21) })
    expect(unlocked(three, 'mahina-saath')).toBeNull()
    expect(three.get('mahina-saath')?.progress).toEqual({ have: 3, need: 4 })
    const s = weeks(12)
    const m = badges({ sessions: s, goal: 1, now: addDays(MON, 7 * 12) })
    expect(unlocked(m, 'mahina-saath')).toBe(s[3]?.startedAt)
    expect(unlocked(m, 'teen-mahine')).toBe(s[11]?.startedAt)
    const gap = badges({ sessions: [...s.slice(0, 11)], goal: 1, now: addDays(MON, 7 * 12) })
    expect(unlocked(gap, 'teen-mahine')).toBeNull()
  })

  test('Saal Bhar Saath: a workout 365 days after the first; 364 is not a year', () => {
    const a = session(MON)
    const early = session(addDays(MON, 364))
    expect(unlocked(badges({ sessions: [a, early] }), 'saal-bhar')).toBeNull()
    const year = session(addDays(MON, 365))
    expect(unlocked(badges({ sessions: [a, early, year] }), 'saal-bhar')).toBe(year.startedAt)
  })

  test('Wapsi: back after 14 days or more; 13 days is not a break', () => {
    const a = session(MON)
    expect(unlocked(badges({ sessions: [a, session(addDays(MON, 13))] }), 'wapsi')).toBeNull()
    const back = session(addDays(MON, 27))
    expect(unlocked(badges({ sessions: [a, session(addDays(MON, 13)), back] }), 'wapsi')).toBe(
      back.startedAt,
    )
  })

  test('Saat Din, Saat Rang: every day of the week at least once', () => {
    expect(unlocked(badges({ sessions: daily(6) }), 'saat-din')).toBeNull()
    const s = daily(7)
    expect(unlocked(badges({ sessions: s }), 'saat-din')).toBe(s[6]?.startedAt)
  })
})

describe('time of day', () => {
  const at = (h: number, m = 0) => new Date(2026, 0, 5, h, m).getTime()
  test.each([
    [3, 59, false, true],
    [4, 0, true, false],
    [6, 59, true, false],
    [7, 0, false, false],
    [20, 59, false, false],
    [21, 0, false, true],
    [23, 30, false, true],
  ])('a start at %i:%i — Subah Ka Tara %s, the night badge %s', (h, m, morning, night) => {
    const s = session(at(h, m))
    const b = badges({ sessions: [s] })
    expect(unlocked(b, 'subah-ka-tara') !== null).toBe(morning)
    expect(unlocked(b, 'raat-ka-raja') !== null).toBe(night)
  })

  test('the night badge is Raja, Rani, or Sitara when sex is not given', () => {
    expect(badges({ sex: 'male' }).get('raat-ka-raja')?.name).toBe('Raat Ka Raja')
    expect(badges({ sex: 'female' }).get('raat-ka-raja')?.name).toBe('Raat Ki Rani')
    expect(badges({ sex: 'unspecified' }).get('raat-ka-raja')?.name).toBe('Raat Ka Sitara')
  })
})

describe('the body', () => {
  test('Leg Day Ka Aashiq: 10 workouts with 4 or more leg sets; 3 are not a leg day', () => {
    const s = daily(10)
    const three = s.flatMap((v) => sets(v, 3, 'barbell-back-squat'))
    expect(unlocked(badges({ sessions: s, sets: three }), 'leg-day')).toBeNull()
    const four = s.flatMap((v) => [
      ...sets(v, 2, 'barbell-back-squat'),
      ...sets(v, 1, 'romanian-deadlift'),
      ...sets(v, 1, 'standing-calf-raise-machine'),
    ])
    expect(unlocked(badges({ sessions: s, sets: four }), 'leg-day')).toBe(s[9]?.startedAt)
    expect(unlocked(badges({ sessions: s.slice(0, 9), sets: four }), 'leg-day')).toBeNull()
  })

  test('Sir Se Pair Tak: all 10 muscle groups as a main target', () => {
    const groups = [
      'incline-barbell-press',
      'barbell-overhead-press',
      'pull-up',
      'barbell-curl',
      'overhead-cable-extension',
      'barbell-back-squat',
      'romanian-deadlift',
      'barbell-hip-thrust',
      'standing-calf-raise-machine',
    ]
    const [a, b] = daily(2)
    if (!a || !b) throw new Error('fixture')
    const nine = groups.flatMap((id) => sets(a, 1, id))
    const m = badges({ sessions: [a, b], sets: nine })
    expect(unlocked(m, 'sir-se-pair')).toBeNull()
    expect(m.get('sir-se-pair')?.progress).toEqual({ have: 9, need: 10 })
    const ten = [...nine, ...sets(b, 1, 'cable-crunch'), ...sets(b, 1, 'gone-exercise')]
    expect(unlocked(badges({ sessions: [a, b], sets: ten }), 'sir-se-pair')).toBe(b.startedAt)
  })
})

describe('wisdom', () => {
  test('Deload Ka Gyaani: a finished deload workout', () => {
    expect(unlocked(badges({ sessions: daily(3) }), 'deload-gyaani')).toBeNull()
    const d = session(addDays(MON, 9), { deload: true })
    expect(unlocked(badges({ sessions: [...daily(3), d] }), 'deload-gyaani')).toBe(d.startedAt)
  })

  test('Ghar Ka Pyaar: an "Aaj ghar pe" workout, or any workout on a home plan', () => {
    const s = daily(2)
    expect(unlocked(badges({ sessions: s }), 'ghar-ka-pyaar')).toBeNull()
    expect(unlocked(badges({ sessions: s, homeKit: true }), 'ghar-ka-pyaar')).toBe(s[0]?.startedAt)
    const home = session(addDays(MON, 5), { atHome: 'bodyweight' })
    expect(unlocked(badges({ sessions: [...s, home] }), 'ghar-ka-pyaar')).toBe(home.startedAt)
  })
})

describe('a rebuilt plan re-locks nothing', () => {
  test('26 weeks at 3 on a 3-day plan, rebuilt to 4 days: every week badge stays', () => {
    const s = Array.from({ length: 26 * 3 }, (_, i) =>
      session(addDays(MON, Math.floor(i / 3) * 7 + (i % 3) * 2), { planId: 'p3' }),
    )
    const now = addDays(MON, 26 * 7)
    const planGoal = (id: string) => (id === 'p3' ? 3 : 4)
    const before = badges({ sessions: s, goal: 3, planGoal, now })
    const after = badges({ sessions: s, goal: 4, planGoal, now })
    for (const id of ['vaada-nibhaya', 'mahina-saath', 'teen-mahine'] as const) {
      expect(unlocked(before, id)).not.toBeNull()
      expect(unlocked(after, id)).toBe(unlocked(before, id))
      expect(after.get(id)?.progress).toEqual(before.get(id)?.progress)
    }
  })
})

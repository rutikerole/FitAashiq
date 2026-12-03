// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { duelText, monthsBefore, pickDuel, spans, summaryDuel, type Duel } from './duel.ts'
import { liftSeries, percentGain, type LiftSession, type LiftSet } from './records.ts'

const at = (y: number, m: number, d: number, h = 7) => new Date(y, m - 1, d, h).getTime()
const w = (kg: number, reps: number, id?: string): LiftSet => ({ kg, reps, sec: null, id })
const s = (sessionId: string, when: number, sets: LiftSet[]): LiftSession => ({
  sessionId,
  at: when,
  sets,
})

describe('monthsBefore', () => {
  test('calendar months, clamped to the shorter month', () => {
    expect(monthsBefore(at(2026, 12, 3), 12)).toBe(at(2025, 12, 3))
    expect(monthsBefore(at(2026, 12, 3), 3)).toBe(at(2026, 9, 3))
    expect(monthsBefore(at(2026, 5, 31), 3)).toBe(at(2026, 2, 28))
    expect(monthsBefore(at(2024, 5, 31), 3)).toBe(at(2024, 2, 29))
    expect(monthsBefore(at(2026, 2, 15), 6)).toBe(at(2025, 8, 15))
  })
})

describe('pickDuel: which two sessions', () => {
  test('"then" is the session closest to a year before "now"', () => {
    const d = pickDuel(
      [
        s('y2', at(2024, 12, 1), [w(50, 5)]),
        s('near', at(2025, 11, 20), [w(60, 5)]),
        s('year', at(2025, 12, 5), [w(62, 5)]),
        s('mid', at(2026, 6, 1), [w(70, 5)]),
        s('now', at(2026, 12, 3), [w(80, 5)]),
      ],
      'weight',
    )
    expect(d?.then.sessionId).toBe('year')
    expect(d?.now.sessionId).toBe('now')
  })

  test('under a year of history: the oldest session at least 3 months old', () => {
    const d = pickDuel(
      [
        s('old', at(2026, 7, 1), [w(60, 5)]),
        s('three', at(2026, 9, 3), [w(65, 5)]),
        s('young', at(2026, 9, 4), [w(70, 5)]),
        s('now', at(2026, 12, 3), [w(80, 5)]),
      ],
      'weight',
    )
    expect(d?.then.sessionId).toBe('old')
    // exactly 3 calendar months counts; a day less does not
    const edge = pickDuel(
      [
        s('three', at(2026, 9, 3), [w(65, 5)]),
        s('young', at(2026, 9, 4), [w(70, 5)]),
        s('now', at(2026, 12, 3), [w(80, 5)]),
      ],
      'weight',
    )
    expect(edge?.then.sessionId).toBe('three')
  })

  test('nothing at least 3 months old: no duel', () => {
    expect(
      pickDuel(
        [s('a', at(2026, 9, 4), [w(60, 5)]), s('now', at(2026, 12, 3), [w(80, 5)])],
        'weight',
      ),
    ).toBeNull()
    expect(pickDuel([s('now', at(2026, 12, 3), [w(80, 5)])], 'weight')).toBeNull()
    expect(pickDuel([], 'weight')).toBeNull()
  })

  test('a tie in distance goes to the earlier session', () => {
    const now = at(2026, 12, 3)
    const year = monthsBefore(now, 12)
    const day = 86_400_000
    const d = pickDuel(
      [
        s('before', year - 10 * day, [w(60, 5)]),
        s('after', year + 10 * day, [w(62, 5)]),
        s('now', now, [w(80, 5)]),
      ],
      'weight',
    )
    expect(d?.then.sessionId).toBe('before')
  })

  test('a chosen "now"; one not on the curve gives null', () => {
    const sessions = [
      s('then', at(2025, 6, 1), [w(60, 5)]),
      s('pick', at(2026, 6, 2), [w(75, 5)]),
      s('empty', at(2026, 8, 2), [w(0, 5)]),
      s('latest', at(2026, 12, 3), [w(80, 5)]),
    ]
    expect(pickDuel(sessions, 'weight', { nowId: 'pick' })?.now.sessionId).toBe('pick')
    expect(pickDuel(sessions, 'weight', { nowId: 'empty' })).toBeNull()
    expect(pickDuel(sessions, 'weight', { nowId: 'nope' })).toBeNull()
  })

  test('a session that lifted nothing is never "then"', () => {
    const d = pickDuel(
      [
        s('zero', at(2025, 12, 3), [w(60, 0)]),
        s('real', at(2026, 2, 1), [w(60, 5)]),
        s('now', at(2026, 12, 3), [w(80, 5)]),
      ],
      'weight',
    )
    expect(d?.then.sessionId).toBe('real')
  })

  test('the minimum gap can be raised (the Summary asks for about 6 months)', () => {
    const sessions = [s('four', at(2026, 8, 1), [w(60, 5)]), s('now', at(2026, 12, 3), [w(80, 5)])]
    expect(pickDuel(sessions, 'weight')).not.toBeNull()
    expect(pickDuel(sessions, 'weight', { minMonths: 6 })).toBeNull()
  })
})

describe('pickDuel: the numbers are the strength curve and records wall numbers', () => {
  test('e1RM from the same best set, gain by percentGain', () => {
    const d = pickDuel(
      [s('then', at(2025, 12, 2), [w(60, 8)]), s('now', at(2026, 12, 1), [w(75, 8), w(80, 5)])],
      'weight',
    )
    expect(d?.metric).toBe('e1rm')
    expect(d?.then.value).toBeCloseTo(76, 6)
    // 75 × 8 = 95 and 80 × 5 = 93.3: the 75 × 8 set names it
    expect(d?.now.set).toMatchObject({ kg: 75, reps: 8 })
    expect(d?.gain).toBe(25)
  })

  test('under-18s never get an estimate: heaviest weight, "heavier"', () => {
    const sessions = [s('then', at(2025, 12, 2), [w(40, 8)]), s('now', at(2026, 12, 1), [w(50, 6)])]
    const d = pickDuel(sessions, 'weight', { noEstimate: true })
    expect(d).toMatchObject({ metric: 'kg', gain: 25 })
    expect(duelText(d as Duel, 'metric', false).word).toBe('heavier')
    expect(pickDuel(sessions, 'weight')?.metric).toBe('e1rm')
  })

  test('bodyweight reps and timed holds', () => {
    const reps = pickDuel(
      [
        s('then', at(2025, 12, 2), [{ kg: null, reps: 6, sec: null }]),
        s('now', at(2026, 12, 1), [{ kg: null, reps: 9, sec: null }]),
      ],
      'reps',
    )
    expect(reps).toMatchObject({ metric: 'reps', gain: 50 })
    const hold = pickDuel(
      [
        s('then', at(2025, 12, 2), [{ kg: null, reps: null, sec: 40 }]),
        s('now', at(2026, 12, 1), [{ kg: null, reps: null, sec: 60 }]),
      ],
      'time',
    )
    expect(hold).toMatchObject({ metric: 'sec', gain: 50 })
  })

  test('agrees with the strength curve and percentGain, for any history', () => {
    const day = 86_400_000
    const start = at(2024, 1, 1)
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            day: fc.integer({ min: 0, max: 900 }),
            kg: fc.integer({ min: 0, max: 200 }),
            reps: fc.integer({ min: 0, max: 15 }),
          }),
          { minLength: 1, maxLength: 30 },
        ),
        (rows) => {
          const sessions = rows.map((r, i) =>
            s(`s${String(i).padStart(3, '0')}`, start + r.day * day, [w(r.kg, r.reps)]),
          )
          const d = pickDuel(sessions, 'weight')
          if (!d) return
          const series = liftSeries(sessions, 'weight')
          expect(d.metric).toBe(series.metric)
          const pts = series.points.filter(
            (p) => p.sessionId === d.then.sessionId || p.sessionId === d.now.sessionId,
          )
          expect(pts.map((p) => p.y)).toEqual([d.then.value, d.now.value])
          expect(d.then.at).toBeLessThanOrEqual(monthsBefore(d.now.at, 3))
          expect(d.gain).toBe(percentGain(pts[0]?.y ?? 0, pts[1]?.y ?? 0))
        },
      ),
    )
  })

  test('same weekday is a fact about the two dates', () => {
    // 2 Dec 2025 and 1 Dec 2026 are both Tuesdays
    const tue = pickDuel(
      [s('a', at(2025, 12, 2), [w(60, 5)]), s('b', at(2026, 12, 1), [w(70, 5)])],
      'weight',
    )
    expect(tue?.sameWeekday).toBe(true)
    const not = pickDuel(
      [s('a', at(2025, 12, 3), [w(60, 5)]), s('b', at(2026, 12, 1), [w(70, 5)])],
      'weight',
    )
    expect(not?.sameWeekday).toBe(false)
  })

  test('spans: is "then" at least N months back', () => {
    const d = pickDuel(
      [s('a', at(2026, 6, 3), [w(60, 5)]), s('b', at(2026, 12, 3), [w(70, 5)])],
      'weight',
    ) as Duel
    expect(spans(d, 6)).toBe(true)
    expect(spans(d, 7)).toBe(false)
  })
})

describe('duelText', () => {
  const duel = (over: Partial<Duel> = {}): Duel => ({
    metric: 'e1rm',
    then: { sessionId: 'a', at: at(2025, 12, 2), value: 76, set: w(60, 8) },
    now: { sessionId: 'b', at: at(2026, 12, 1), value: 97.33333, set: w(80, 6) },
    gain: 28,
    sameWeekday: true,
    ...over,
  })

  test('metric e1RM, same Tuesday', () => {
    expect(duelText(duel(), 'metric', false)).toEqual({
      then: {
        date: '2 Dec 2025',
        set: '60 × 8',
        small: { shown: '76 kg e1RM', spoken: '76 kg e1RM' },
        value: { shown: '76 kg e1RM', spoken: '76 kg e1RM' },
      },
      now: {
        date: '1 Dec 2026',
        set: '80 × 6',
        small: { shown: '97.3 kg e1RM', spoken: '97.3 kg e1RM' },
        value: { shown: '97.3 kg e1RM', spoken: '97.3 kg e1RM' },
      },
      percent: '+28%',
      word: 'stronger',
      weekday: 'same Tuesday',
    })
  })

  test('imperial, per hand: pounds with the /haath mark, read "per hand"', () => {
    const t = duelText(duel({ sameWeekday: false }), 'imperial', true)
    expect(t.then.set).toBe('132.3 × 8')
    expect(t.now.value).toEqual({ shown: '214.6 lb/haath e1RM', spoken: '214.6 lb per hand e1RM' })
    expect(t.weekday).toBeNull()
  })

  test('heaviest weight has no e1RM tag', () => {
    expect(
      duelText(duel({ metric: 'kg', now: { ...duel().now, value: 80 } }), 'metric', false),
    ).toMatchObject({ now: { value: { shown: '80 kg' } }, word: 'heavier' })
  })

  test('reps and holds', () => {
    const reps = duelText(
      duel({
        metric: 'reps',
        then: { ...duel().then, value: 6 },
        now: { ...duel().now, value: 12 },
        gain: 100,
      }),
      'imperial',
      false,
    )
    expect(reps).toMatchObject({
      then: { set: '6', small: { shown: 'reps' }, value: { shown: '6 reps' } },
      now: { set: '12', value: { spoken: '12 reps' } },
      percent: '+100%',
      word: 'more reps',
    })
    const hold = duelText(
      duel({
        metric: 'sec',
        then: { ...duel().then, value: 40 },
        now: { ...duel().now, value: 60 },
      }),
      'metric',
      false,
    )
    expect(hold).toMatchObject({
      then: {
        set: '40 s',
        small: { shown: 'hold' },
        value: { shown: '40 s hold', spoken: '40 second hold' },
      },
      word: 'longer hold',
    })
  })

  test('no gain and a loss are said plainly, never as a win', () => {
    expect(duelText(duel({ gain: 0 }), 'metric', false)).toMatchObject({
      percent: '0%',
      word: 'barabar',
    })
    expect(duelText(duel({ gain: -8 }), 'metric', false)).toMatchObject({
      percent: '−8%',
      word: 'comeback loading',
    })
  })
})

describe('summaryDuel: the one row the Summary offers', () => {
  const now = at(2026, 12, 1)
  const d = (gain: number, then: number, metric: Duel['metric'] = 'e1rm'): Duel => ({
    metric,
    then: { sessionId: 't', at: then, value: 100, set: w(80, 5) },
    now: { sessionId: 'n', at: now, value: 100 + gain, set: w(90, 5) },
    gain,
    sameWeekday: false,
  })
  const year = at(2025, 12, 1)

  test('only a gain, and only from at least 6 months back', () => {
    expect(summaryDuel([{ exerciseId: 'a', duel: d(0, year) }])).toBeNull()
    expect(summaryDuel([{ exerciseId: 'a', duel: d(-5, year) }])).toBeNull()
    expect(summaryDuel([{ exerciseId: 'a', duel: d(20, at(2026, 6, 2)) }])).toBeNull()
    expect(summaryDuel([{ exerciseId: 'a', duel: d(20, at(2026, 6, 1)) }])?.exerciseId).toBe('a')
    expect(summaryDuel([])).toBeNull()
  })

  test('ranked as the records wall ranks: a compound lift before an isolation stack', () => {
    const picks = [
      { exerciseId: 'pallof', duel: d(36, year, 'kg') },
      { exerciseId: 'rdl', duel: d(23, year, 'kg') },
      { exerciseId: 'squat', duel: d(14, year, 'kg') },
    ]
    expect(summaryDuel(picks, (id) => id !== 'pallof')?.exerciseId).toBe('rdl')
    // Without the library's mechanic every lift counts as compound: the biggest gain.
    expect(summaryDuel(picks)?.exerciseId).toBe('pallof')
    // An estimate outranks a heaviest weight; reps come last.
    expect(
      summaryDuel([
        { exerciseId: 'reps', duel: d(90, year, 'reps') },
        { exerciseId: 'kg', duel: d(50, year, 'kg') },
        { exerciseId: 'e1rm', duel: d(5, year) },
      ])?.exerciseId,
    ).toBe('e1rm')
  })

  test('a tie in gain goes to the longer span, then the lift done first', () => {
    expect(
      summaryDuel([
        { exerciseId: 'a', duel: d(10, year) },
        { exerciseId: 'b', duel: d(10, at(2025, 11, 1)) },
      ])?.exerciseId,
    ).toBe('b')
    expect(
      summaryDuel([
        { exerciseId: 'a', duel: d(10, year) },
        { exerciseId: 'b', duel: d(10, year) },
      ])?.exerciseId,
    ).toBe('a')
  })
})

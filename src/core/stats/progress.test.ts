// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { addDays, dayKey, weekKey, weekStart } from '../dates.ts'
import { buildCalendar, heatFor, median, sessionToOpen } from './calendar.ts'
import {
  areaPath,
  availableRanges,
  downsample,
  nearest,
  niceTicks,
  project,
  rangeStart,
  recordFlags,
  smoothPath,
  sparkline,
  thin,
} from './chart.ts'
import { digest, type DaySession, type LoggedSet } from './digest.ts'
import { bigNumber, hours } from './format.ts'
import {
  liftRecord,
  liftSeries,
  percentGain,
  rankRecords,
  wallTier,
  type LiftRecord,
} from './records.ts'

const DAY = 86_400_000
// Wednesday 2 Dec 2026, 18:00 local.
const NOW = new Date(2026, 11, 2, 18, 0).getTime()
const at = (y: number, m: number, d: number, h = 7) => new Date(y, m, d, h).getTime()

const set = (
  sessionId: string,
  exerciseId: string,
  kg: number | null,
  reps: number | null,
  kind: 'work' | 'warmup' = 'work',
  sec: number | null = null,
): LoggedSet => ({ sessionId, exerciseId, kg, reps, sec, kind })

describe('digest: one pass over the logs', () => {
  const sessions = [
    { id: 'a', startedAt: at(2026, 10, 30, 7), endedAt: at(2026, 10, 30, 8) },
    { id: 'b', startedAt: at(2026, 11, 1, 7), endedAt: at(2026, 11, 1, 7) + 45 * 60_000 },
    { id: 'c', startedAt: at(2026, 11, 1, 19), endedAt: null },
  ]
  const sets = [
    set('a', 'bench', 100, 5),
    set('a', 'bench', 100, 4),
    set('a', 'bench', 40, 8, 'warmup'),
    set('b', 'bench', 102.5, 5),
    set('b', 'pushup', null, 20),
    set('c', 'plank', null, null, 'work', 60),
    set('x', 'bench', 200, 5), // not a finished session
    set('a', 'bench', 120, 0), // a failed attempt lifts nothing
  ]
  const d = digest(sessions, sets)

  test('lifetime totals are the sum of each workout’s Volume and Time', () => {
    expect(d.lifetime).toEqual({
      workouts: 3,
      kg: 100 * 5 + 100 * 4 + 102.5 * 5,
      reps: 5 + 4 + 5 + 20,
      ms: 3_600_000 + 45 * 60_000,
    })
  })

  test('days hold every finished session started that day, with its working sets', () => {
    expect(d.days.get(dayKey(at(2026, 10, 30)))).toEqual([
      { id: 'a', at: sessions[0]?.startedAt, sets: 3 },
    ])
    expect(d.days.get(dayKey(at(2026, 11, 1)))?.map((s) => [s.id, s.sets])).toEqual([
      ['b', 2],
      ['c', 1],
    ])
  })

  test('lifts group working sets by session; warm-ups and unfinished sessions stay out', () => {
    const bench = d.lifts.get('bench') ?? []
    expect(bench.map((s) => [s.sessionId, s.sets.length])).toEqual([
      ['a', 3],
      ['b', 1],
    ])
    expect(d.lifts.get('plank')?.[0]?.sets[0]?.sec).toBe(60)
  })

  test('nothing logged: zero totals, no days, no lifts', () => {
    const e = digest([], [])
    expect(e.lifetime).toEqual({ workouts: 0, kg: 0, reps: 0, ms: 0 })
    expect(e.days.size + e.lifts.size).toBe(0)
  })
})

describe('liftSeries: what a strength curve plots', () => {
  const s = (sessionId: string, day: number, sets: [number | null, number | null][]) => ({
    sessionId,
    at: at(2026, 0, day),
    sets: sets.map(([kg, reps]) => ({ kg, reps, sec: null })),
  })

  test('weighted lifts plot the best estimated 1RM per session, oldest first', () => {
    const series = liftSeries(
      [
        s('b', 5, [
          [100, 5],
          [105, 3],
        ]),
        s('a', 1, [[100, 1]]),
      ],
      'weight',
    )
    expect(series.metric).toBe('e1rm')
    expect(series.points.map((p) => p.sessionId)).toEqual(['a', 'b'])
    expect(series.points[0]?.y).toBe(100)
    expect(series.points[1]?.y).toBeCloseTo(100 * (1 + 5 / 30))
    // The set behind each value: 100 × 5 (116.7) beats 105 × 3 (115.5).
    expect(series.points[1]?.from).toEqual({ kg: 100, reps: 5, sec: null })
  })

  test('one high-rep session switches the whole curve to heaviest weight', () => {
    const series = liftSeries([s('a', 1, [[12, 12]]), s('b', 2, [[14, 10]])], 'weight')
    expect(series.metric).toBe('kg')
    expect(series.points.map((p) => p.y)).toEqual([12, 14])
  })

  test('a session of only failed (0-rep) sets is left out, not drawn as zero', () => {
    const series = liftSeries([s('a', 1, [[60, 5]]), s('b', 2, [[70, 0]])], 'weight')
    expect(series.points.map((p) => p.sessionId)).toEqual(['a'])
  })

  test('under-18s never get an estimate (ADR-010)', () => {
    const series = liftSeries([s('a', 1, [[40, 8]])], 'weight', { noEstimate: true })
    expect(series).toMatchObject({ metric: 'kg', points: [{ y: 40 }] })
  })

  test('bodyweight lifts plot reps, holds plot seconds', () => {
    expect(liftSeries([s('a', 1, [[null, 12]])], 'reps')).toMatchObject({
      metric: 'reps',
      points: [{ y: 12 }],
    })
    const hold = liftSeries(
      [{ sessionId: 'a', at: 1, sets: [{ kg: null, reps: null, sec: 45 }] }],
      'time',
    )
    expect(hold).toMatchObject({ metric: 'sec', points: [{ y: 45 }] })
  })
})

describe('records wall', () => {
  test('percent gain from the first session to the best, whole percent', () => {
    expect(percentGain(60, 90)).toBe(50)
    expect(percentGain(100, 100)).toBe(0)
    expect(percentGain(0, 10)).toBeNull()
    expect(percentGain(60, 81.4)).toBe(36)
  })

  test('a lift record: best, first and gain (null until a second session)', () => {
    const series = {
      metric: 'e1rm' as const,
      points: [
        { x: 1, y: 80, sessionId: 'a', from: { kg: 80, reps: 1, sec: null } },
        { x: 2, y: 100, sessionId: 'b', from: { kg: 100, reps: 1, sec: null } },
        { x: 3, y: 95, sessionId: 'c', from: { kg: 95, reps: 1, sec: null } },
      ],
    }
    expect(liftRecord('squat', series)).toEqual({
      exerciseId: 'squat',
      metric: 'e1rm',
      best: 100,
      bestAt: 2,
      bestSet: { kg: 100, reps: 1, sec: null },
      first: 80,
      firstAt: 1,
      gain: 25,
      sessions: 3,
      values: [80, 100, 95],
    })
    expect(liftRecord('squat', { metric: 'e1rm', points: [] })).toBeNull()
    const one = { x: 1, y: 80, sessionId: 'a', from: { kg: 80, reps: 1, sec: null } }
    expect(liftRecord('squat', { metric: 'e1rm', points: [one] })?.gain).toBeNull()
  })

  const rec = (id: string, metric: LiftRecord['metric'], best: number, sessions = 3) => ({
    exerciseId: id,
    metric,
    best,
    bestAt: 0,
    bestSet: { kg: best, reps: 1, sec: null },
    first: best,
    firstAt: 0,
    gain: 0,
    sessions,
    values: [best],
  })

  test('top lifts by e1RM, then by heaviest weight, then bodyweight work fills the wall', () => {
    const ranked = rankRecords([
      rec('curl', 'e1rm', 30),
      rec('plank', 'sec', 90, 40),
      rec('squat', 'e1rm', 140),
      rec('pushup', 'reps', 30, 50),
      rec('deadlift', 'kg', 160),
      rec('bench', 'e1rm', 100),
    ])
    // The deadlift's 160 kg is a heaviest weight, never ranked against the estimates.
    expect(ranked.map((r) => r.exerciseId)).toEqual([
      'squat',
      'bench',
      'curl',
      'deadlift',
      'pushup',
    ])
  })

  test('ties are stable: more sessions, then by id; zero bests are left out', () => {
    const ranked = rankRecords(
      [
        rec('b', 'e1rm', 100, 2),
        rec('a', 'e1rm', 100, 2),
        rec('c', 'e1rm', 100, 9),
        rec('z', 'reps', 0),
      ],
      10,
    )
    expect(ranked.map((r) => r.exerciseId)).toEqual(['c', 'a', 'b'])
  })

  test('compound lifts headline: a 110 kg isolation stack never outranks a 90 kg squat', () => {
    const iso = new Set(['reverse-pec-deck', 'pallof-press', 'curl'])
    const ranked = rankRecords(
      [
        rec('reverse-pec-deck', 'kg', 110),
        rec('pallof-press', 'kg', 100),
        rec('curl', 'e1rm', 45),
        rec('squat', 'kg', 90),
        rec('leg-press', 'e1rm', 93),
        rec('row', 'e1rm', 75),
        rec('pullup', 'reps', 11, 90),
      ],
      7,
      (id) => !iso.has(id),
    )
    // Compound e1RM, compound heaviest, isolation e1RM, isolation heaviest, then reps.
    expect(ranked.map((r) => r.exerciseId)).toEqual([
      'leg-press',
      'row',
      'squat',
      'curl',
      'reverse-pec-deck',
      'pallof-press',
      'pullup',
    ])
    // The top 5 hold no isolation stack while compounds can fill it.
    expect(rankRecords(ranked, 3, (id) => !iso.has(id)).map((r) => r.exerciseId)).toEqual([
      'leg-press',
      'row',
      'squat',
    ])
  })

  test('each tier holds one measure: an estimate is never ranked between two heaviest weights', () => {
    const ranked = rankRecords(
      [rec('a', 'kg', 200), rec('b', 'e1rm', 50), rec('c', 'kg', 100), rec('d', 'e1rm', 60)],
      4,
      () => true,
    )
    const metrics = ranked.map((r) => r.metric)
    // Once the wall switches to heaviest weights it never switches back.
    expect(metrics).toEqual(['e1rm', 'e1rm', 'kg', 'kg'])
    expect(wallTier({ metric: 'e1rm' }, true)).toBe(0)
    expect(wallTier({ metric: 'kg' }, true)).toBe(1)
    expect(wallTier({ metric: 'e1rm' }, false)).toBe(2)
    expect(wallTier({ metric: 'kg' }, false)).toBe(3)
    expect(wallTier({ metric: 'reps' }, true)).toBe(4)
    expect(wallTier({ metric: 'sec' }, false)).toBe(4)
  })
})

describe('Ishq Calendar model', () => {
  const day = (id: string, t: number, sets: number): DaySession => ({ id, at: t, sets })
  const log = (entries: DaySession[]) => {
    const m = new Map<string, DaySession[]>()
    for (const e of entries) m.set(dayKey(e.at), [...(m.get(dayKey(e.at)) ?? []), e])
    return m
  }

  test('53 Monday-first weeks ending with this week; today outlined; later days are future', () => {
    const cal = buildCalendar({ days: new Map(), now: NOW, paused: new Set(), goal: 3 })
    expect(cal.weeks).toHaveLength(53)
    for (const w of cal.weeks) {
      expect(w.days).toHaveLength(7)
      expect(new Date(w.start).getDay()).toBe(1)
      expect(w.start).toBe(weekStart(w.start))
    }
    expect(cal.weeks[52]?.start).toBe(weekStart(NOW))
    expect(cal.today).toEqual({ col: 52, row: 2 }) // Wednesday
    const thisWeek = cal.weeks[52]?.days ?? []
    expect(thisWeek.map((d) => d.future)).toEqual([false, false, false, true, true, true, true])
    expect(thisWeek.filter((d) => d.today).map((d) => d.key)).toEqual([dayKey(NOW)])
  })

  test('sets, sessions and the session a tap opens, per day', () => {
    const t = at(2026, 11, 1, 7)
    const cal = buildCalendar({
      days: log([
        day('main', t, 18),
        day('extra', t + 3_600_000, 4),
        day('old', at(2026, 0, 6), 12),
      ]),
      now: NOW,
      paused: new Set(),
      goal: 3,
    })
    const tue = cal.weeks[52]?.days[1]
    expect(tue).toMatchObject({ sets: 22, sessions: 2, open: 'main' })
    expect(cal.dates).toBe(3)
    expect(cal.activeDays).toBe(2)
    expect(cal.sets).toBe(34)
  })

  test('a session logged after "now" (a clock change) never lands on a future day', () => {
    const cal = buildCalendar({
      days: log([day('later', addDays(NOW, 2), 10)]),
      now: NOW,
      paused: new Set(),
      goal: 3,
    })
    expect(cal.dates).toBe(0)
    expect(cal.weeks[52]?.days[4]?.sessions).toBe(0)
  })

  test('a day older than 53 weeks is outside the window', () => {
    const cal = buildCalendar({
      days: log([day('old', addDays(NOW, -400), 10)]),
      now: NOW,
      paused: new Set(),
      goal: 3,
    })
    expect(cal.dates).toBe(0)
  })

  test('the tapped session: most sets, then the later one', () => {
    expect(sessionToOpen([])).toBeNull()
    expect(sessionToOpen([day('a', 1, 4), day('b', 2, 9), day('c', 3, 2)])).toBe('b')
    expect(sessionToOpen([day('a', 1, 9), day('b', 2, 9)])).toBe('b')
  })

  test('heat is measured against the person’s own normal day', () => {
    expect(median([])).toBe(0)
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(heatFor(0, 0, 20)).toBe(0)
    expect(heatFor(0, 1, 20)).toBe(1) // a finished session with only warm-ups still shows
    expect([5, 12, 17, 20, 24, 25, 40].map((s) => heatFor(s, 1, 20))).toEqual([1, 2, 3, 4, 4, 5, 5])
    expect(heatFor(10, 1, 0)).toBe(4)
  })

  test('month labels sit on each month’s first column, at least 3 columns apart', () => {
    const cal = buildCalendar({ days: new Map(), now: NOW, paused: new Set(), goal: 3 })
    const cols = cal.months.map((m) => m.col)
    for (let i = 1; i < cols.length; i++)
      expect((cols[i] ?? 0) - (cols[i - 1] ?? 0)).toBeGreaterThanOrEqual(3)
    expect(cal.months.map((m) => m.label)).toContain('Jan ’26')
    for (const m of cal.months) {
      const start = new Date(cal.weeks[m.col]?.start ?? 0)
      const prev = new Date(cal.weeks[m.col - 1]?.start ?? 0)
      if (m.col > 0) expect(prev.getMonth()).not.toBe(start.getMonth())
    }
  })

  test('paused weeks are marked and never break the year’s longest streak', () => {
    const goal = 2
    const entries: DaySession[] = []
    // Six weeks of two sessions, but the 3rd week (sick) had none.
    const w0 = addDays(weekStart(NOW), -7 * 7)
    for (let w = 0; w < 6; w++) {
      if (w === 2) continue
      entries.push(
        day(`s${String(w)}a`, addDays(w0, 7 * w), 10),
        day(`s${String(w)}b`, addDays(w0, 7 * w + 2), 10),
      )
    }
    const sick = weekKey(addDays(w0, 14))
    const paused = buildCalendar({ days: log(entries), now: NOW, paused: new Set([sick]), goal })
    expect(paused.bestRun).toBe(5)
    expect(paused.weeks.find((w) => w.key === sick)?.paused).toBe(true)
    const broken = buildCalendar({ days: log(entries), now: NOW, paused: new Set(), goal })
    expect(broken.bestRun).toBe(3)
  })

  test('property: every past day is in exactly one cell; sets add up', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 380 }), fc.integer({ min: 0, max: 40 })), {
          maxLength: 60,
        }),
        fc.integer({ min: 0, max: 6 }),
        (entries, shift) => {
          const now = addDays(NOW, shift)
          const list = entries.map(([back, sets], i) => day(String(i), addDays(now, -back), sets))
          const cal = buildCalendar({ days: log(list), now, paused: new Set(), goal: 3 })
          const first = cal.weeks[0]?.start ?? 0
          const inside = list.filter((e) => e.at >= first)
          expect(cal.dates).toBe(inside.length)
          expect(cal.sets).toBe(inside.reduce((s, e) => s + e.sets, 0))
          const keys = cal.weeks.flatMap((w) => w.days.map((d) => d.key))
          expect(new Set(keys).size).toBe(371)
        },
      ),
      { numRuns: 60 },
    )
  })
})

describe('chart geometry', () => {
  test('nice ticks enclose the data in round steps', () => {
    expect(niceTicks(62, 98, 4)).toEqual([60, 80, 100])
    expect(niceTicks(61, 79, 4)).toEqual([60, 70, 80])
    expect(niceTicks(0, 10, 3)).toEqual([0, 5, 10])
    expect(niceTicks(10, 0, 3)).toEqual([0, 5, 10])
    const flat = niceTicks(100, 100, 3)
    expect(flat[0]).toBeLessThan(100)
    expect(flat[flat.length - 1]).toBeGreaterThan(100)
    expect(niceTicks(Number.NaN, 1)).toEqual([])
    // Whole-number measures (reps, seconds) get whole-number ticks.
    expect(niceTicks(24, 31, 4)).toEqual([22.5, 25, 27.5, 30, 32.5])
    expect(niceTicks(24, 31, 4, { integer: true })).toEqual([20, 25, 30, 35])
    expect(niceTicks(3, 4, 4, { integer: true })).toEqual([3, 4])
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        (a, b) => {
          const t = niceTicks(Math.min(a, b), Math.max(a, b), 4)
          expect(t[0]).toBeLessThanOrEqual(Math.min(a, b) + 1e-6)
          expect(t[t.length - 1]).toBeGreaterThanOrEqual(Math.max(a, b) - 1e-6)
          expect(t.length).toBeLessThanOrEqual(20)
        },
      ),
      { numRuns: 200 },
    )
  })

  const box = { width: 300, height: 120, top: 10, right: 10, bottom: 10, left: 10 }

  test('projection maps the domain onto the box (y grows downward)', () => {
    const pts = project(
      [
        { x: 0, y: 0 },
        { x: 10, y: 50 },
      ],
      box,
      [0, 10],
      [0, 50],
    )
    expect(pts).toEqual([
      { x: 10, y: 110 },
      { x: 290, y: 10 },
    ])
    expect(project([{ x: 5, y: 5 }], box, [5, 5], [5, 5])).toEqual([{ x: 150, y: 60 }])
  })

  test('the smooth curve passes through every point and never overshoots', () => {
    const pts = [
      { x: 0, y: 50 },
      { x: 10, y: 40 },
      { x: 20, y: 40 },
      { x: 30, y: 10 },
      { x: 40, y: 30 },
    ]
    const d = smoothPath(pts)
    expect(d.startsWith('M0,50')).toBe(true)
    for (const p of pts.slice(1)) expect(d).toContain(` ${String(p.x)},${String(p.y)}`)
    // Control points of the flat 40→40 segment stay flat (monotone: no fake bump).
    expect(d).toContain('C13.3,40 16.7,40 20,40')
    const ys = [...d.matchAll(/-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]))
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10)
    expect(Math.max(...ys)).toBeLessThanOrEqual(50)
    expect(smoothPath([])).toBe('')
    expect(smoothPath([{ x: 1, y: 2 }])).toBe('M1,2')
  })

  test('the area closes down to the baseline', () => {
    const d = areaPath(
      [
        { x: 0, y: 5 },
        { x: 10, y: 1 },
      ],
      20,
    )
    expect(d.endsWith('L10,20L0,20Z')).toBe(true)
    expect(areaPath([{ x: 0, y: 1 }], 20)).toBe('')
  })

  test('records: each value beating every earlier one; the first is a baseline', () => {
    expect(recordFlags([60, 65, 65, 62, 70])).toEqual([false, true, false, false, true])
    expect(recordFlags([])).toEqual([])
  })

  test('range starts: same day n months back; month ends clamp', () => {
    const now = new Date(2026, 4, 31, 15).getTime() // 31 May
    expect(new Date(rangeStart('3m', now)).toDateString()).toBe(
      new Date(2026, 1, 28).toDateString(),
    )
    expect(rangeStart('6m', now)).toBe(new Date(2025, 10, 30).getTime())
    expect(rangeStart('1y', now)).toBe(new Date(2025, 4, 31).getTime())
    expect(rangeStart('all', now)).toBe(-Infinity)
  })

  test('only ranges that hide something and still draw a line are offered', () => {
    const xs = [addDays(NOW, -500), addDays(NOW, -200), addDays(NOW, -100), addDays(NOW, -10)]
    expect(availableRanges(xs, NOW)).toEqual(['6m', '1y', 'all'])
    expect(availableRanges([addDays(NOW, -10), addDays(NOW, -2)], NOW)).toEqual(['all'])
    expect(availableRanges([], NOW)).toEqual(['all'])
  })

  test('nearest point for scrubbing', () => {
    const xs = [0, 10, 20, 40]
    expect(nearest(xs, -5)).toBe(0)
    expect(nearest(xs, 14)).toBe(1)
    expect(nearest(xs, 16)).toBe(2)
    expect(nearest(xs, 31)).toBe(3)
    expect(nearest(xs, 99)).toBe(3)
    expect(nearest([], 1)).toBe(-1)
    expect(nearest([7], 1)).toBe(0)
  })

  test('thinning a long history keeps real sessions: each stretch’s best, the first, the latest', () => {
    const pts = Array.from({ length: 200 }, (_, i) => ({
      x: i * DAY,
      y: 50 + (i % 7 === 6 ? -20 : i / 10),
    }))
    const t = thin(pts, 40)
    expect(t.length).toBeLessThanOrEqual(40)
    expect(t[0]).toBe(pts[0])
    expect(t[t.length - 1]).toBe(pts[199])
    for (const p of t) expect(pts).toContain(p)
    expect(thin(pts.slice(0, 10), 40)).toHaveLength(10)
    // A plateau: the session that first reached a number is the record, and it is the one kept.
    const plateau = Array.from({ length: 200 }, (_, i) => ({
      x: i * DAY,
      y: i < 30 ? 50 : i < 90 ? 60 : 70,
    }))
    const kept = thin(plateau, 40)
    expect(kept).toContain(plateau[30])
    expect(kept).toContain(plateau[90])
    fc.assert(
      fc.property(
        // Whole numbers: plateaus (ties) are what real training looks like.
        fc.array(fc.integer({ min: 0, max: 8 }), { minLength: 1, maxLength: 300 }),
        fc.integer({ min: 3, max: 60 }),
        (ys, max) => {
          const series = ys.map((y, i) => ({ x: i * 3 * DAY, y }))
          const out = thin(series, max)
          expect(out.length).toBeLessThanOrEqual(max)
          expect(out.map((p) => p.x)).toEqual([...out.map((p) => p.x)].sort((a, b) => a - b))
          // The all-time best survives; first and latest are always there.
          expect(Math.max(...out.map((p) => p.y))).toBe(Math.max(...ys))
          // A record is never thinned away: each stretch with a record keeps one (a record found
          // on the full series), so the gold markers tell the same story.
          const full = recordFlags(ys)
          const keptRecords = out.filter((p) => full[series.indexOf(p)]).length
          const stretches = new Set(
            series
              .filter((_, i) => full[i])
              .map((p) =>
                Math.min(
                  max - 3,
                  Math.floor((p.x / ((series.length - 1) * 3 * DAY || 1)) * (max - 2)),
                ),
              ),
          )
          if (series.length > max) expect(keptRecords).toBeGreaterThanOrEqual(stretches.size)
          expect(out[0]).toBe(series[0])
          expect(out[out.length - 1]).toBe(series[series.length - 1])
        },
      ),
      { numRuns: 200 },
    )
  })

  test('downsampling keeps every bucket’s best and the latest value', () => {
    expect(downsample([1, 2, 3], 5)).toEqual([1, 2, 3])
    const v = Array.from({ length: 100 }, (_, i) => (i === 37 ? 999 : i % 10))
    const d = downsample(v, 10)
    expect(d).toHaveLength(10)
    expect(d).toContain(999)
    expect(d[d.length - 1]).toBe(9)
  })

  test('sparklines: a smooth line, an area and the last point', () => {
    const s = sparkline([1, 3, 2, 5], 100, 30)
    expect(s.line.startsWith('M3,')).toBe(true)
    expect(s.area.endsWith('Z')).toBe(true)
    expect(s.last).toEqual({ x: 97, y: 3 })
    expect(sparkline([], 100, 30)).toEqual({ line: '', area: '', last: null })
    // One session: its dot on the left and a level line to beat.
    expect(sparkline([4], 100, 30)).toEqual({
      line: 'M3,15L97,15',
      area: '',
      last: { x: 3, y: 15 },
    })
  })
})

describe('big numbers', () => {
  test('Indian style: grouping, then lakh and crore, rounded down', () => {
    expect(bigNumber(84250)).toBe('84,250')
    expect(bigNumber(99999.9)).toBe('99,999')
    expect(bigNumber(412_399)).toBe('4.1 lakh')
    expect(bigNumber(5_819_999)).toBe('58.1 lakh')
    expect(bigNumber(12_345_678)).toBe('1.2 crore')
    expect(bigNumber(-5)).toBe('0')
  })
  test('western style for imperial', () => {
    expect(bigNumber(84250, 'western')).toBe('84,250')
    expect(bigNumber(412_399, 'western')).toBe('412.3K')
    expect(bigNumber(5_819_999, 'western')).toBe('5.8M')
  })
  test('hours: one decimal under ten', () => {
    expect(hours(0)).toBe('0')
    expect(hours(2.56 * 3_600_000)).toBe('2.5')
    expect(hours(143.9 * 3_600_000)).toBe('143')
    expect(hours(DAY)).toBe('24')
  })
})

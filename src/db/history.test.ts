// exerciseHistory reads a page at a time and stops early (pass 61): it must return exactly what
// reading everything returned, on any history, and be much faster on a long one.
import { afterEach, expect, test } from 'vitest'
import type { SetLog } from '../core/types.ts'
import { openDb, type AppDB, type SessionRow } from './db.ts'
import { effortFromRir, effortOf, exerciseHistory } from './repo.ts'

const dbs: AppDB[] = []
let n = 0
const fresh = () => {
  const d = openDb(`history-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})

/** The pre-pass-61 implementation: read every set, then judge sessions newest first. */
async function reference(exerciseId: string, limit: number, d: AppDB) {
  const sets = await d.sets
    .where('[exerciseId+doneAt]')
    .between([exerciseId, -Infinity], [exerciseId, Infinity])
    .reverse()
    .toArray()
  const order: string[] = []
  const bySession = new Map<string, SetLog[]>()
  for (const s of sets) {
    if (s.kind !== 'work') continue
    if (!bySession.has(s.sessionId)) {
      order.push(s.sessionId)
      bySession.set(s.sessionId, [])
    }
    bySession.get(s.sessionId)?.push(s)
  }
  const sessions = await d.sessions.bulkGet(order)
  const out: { at: number; sets: SetLog[]; effort: unknown }[] = []
  for (const [i, id] of order.entries()) {
    const session = sessions[i]
    if (session?.status !== 'done' || session.deload) continue
    const logged = (bySession.get(id) ?? []).sort((a, b) => a.order - b.order)
    const effort =
      effortOf(session, logged[0]?.slotId ?? '', exerciseId) ??
      effortFromRir(logged[logged.length - 1]?.rir ?? null)
    out.push({ at: session.startedAt, sets: logged, effort })
    if (out.length >= limit) break
  }
  return out
}

/** A random history: sessions in time order, each logging warm-ups and work sets for 1–3 lifts. */
async function seed(
  d: AppDB,
  sessions: number,
  rand: () => number,
  setsPer = 4,
  skipShare = 0.15,
  clockJumps = 0,
) {
  const lifts = ['leg-press', 'barbell-bench-press', 'lat-pulldown']
  const rows: SessionRow[] = []
  const sets: SetLog[] = []
  let t = Date.UTC(2020, 0, 1)
  for (let i = 0; i < sessions; i++) {
    const id = `s${String(i)}`
    const r = rand()
    const status = r < 0.1 ? 'discarded' : r < 0.15 && i === sessions - 1 ? 'active' : 'done'
    rows.push({
      id,
      planId: 'p',
      dayId: 'd1',
      dayIndex: 0,
      kind: 'full_a',
      status,
      startedAt: t,
      endedAt: status === 'done' ? t + 3_600_000 : null,
      block: 0,
      week: 0,
      deload: rand() < skipShare,
      atHome: null,
      atHomeExtras: [],
      items: [],
      effort: rand() < 0.5 ? { [`slot-0|${lifts[0] ?? ''}`]: 'right' } : {},
      restEndsAt: null,
      restTotalSec: 0,
      lastActivityAt: t,
    })
    let order = 0
    for (const [k, lift] of lifts.entries()) {
      if (rand() < 0.3) continue
      for (let j = 0; j < setsPer; j++)
        sets.push({
          id: `${id}-${String(k)}-${String(j)}`,
          sessionId: id,
          exerciseId: lift,
          slotId: `slot-${String(k)}`,
          order: order++,
          kind: j === 0 ? 'warmup' : 'work',
          kg: 20 + j,
          reps: 8,
          sec: null,
          rir: rand() < 0.5 ? 2 : null,
          // A phone clock wrong by a year, fixed mid-workout: this session's first sets sit far
          // from its last ones, among other sessions' (pass 62).
          doneAt:
            t + order * 60_000 + (rand() < clockJumps && j < setsPer / 2 ? 365 * 86_400_000 : 0),
        })
    }
    t += 2 * 86_400_000
  }
  await d.sessions.bulkAdd(rows)
  await d.sets.bulkAdd(sets)
}

test('paged history returns exactly what reading everything returned, on random histories', async () => {
  let x = 12345
  const rand = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  for (let round = 0; round < 5; round++) {
    const d = fresh()
    // Sessions big enough (up to ~150 sets of one lift) that the 200-set pages split them, and
    // many skipped (deload) sessions so the read must go several pages deep.
    await seed(
      d,
      4 + Math.floor(rand() * 20),
      rand,
      4 + Math.floor(rand() * 120),
      rand() * 0.8,
      0.1,
    )
    for (const lift of ['leg-press', 'barbell-bench-press', 'lat-pulldown'])
      for (const limit of [1, 2, 3, 5])
        expect(await exerciseHistory(lift, limit, d)).toEqual(await reference(lift, limit, d))
  }
}, 180_000)

test('on a long history it reads only what it needs (much faster than reading everything)', async () => {
  let x = 7
  const rand = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  const d = fresh()
  await seed(d, 700, rand, 8) // ~12,000 sets
  // Best of 5 per side: a GC pause or a busy machine can only make a run slower, never faster,
  // so the minimum measures the code, not the moment (pass 62: a 6 ms side is easy to disturb).
  const best = async (f: () => Promise<unknown>) => {
    let min = Infinity
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now()
      await f()
      min = Math.min(min, performance.now() - t0)
    }
    return min
  }
  // Warm both up first: the fast side is only milliseconds, and a cold first run would decide it.
  await exerciseHistory('leg-press', 2, d)
  await reference('leg-press', 2, d)
  const paged = await best(() => exerciseHistory('leg-press', 2, d))
  const full = await best(() => reference('leg-press', 2, d))
  expect(paged * 4).toBeLessThan(full)
}, 180_000)

test('a clock fixed mid-workout splits a session in time; its history still has every set', async () => {
  const d = fresh()
  let x = 99
  const rand = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  await seed(d, 70, rand, 6, 0.1, 0.3)
  for (const limit of [1, 2, 5, 100])
    expect(await exerciseHistory('leg-press', limit, d)).toEqual(
      await reference('leg-press', limit, d),
    )
})

test('a set logged or a workout discarded during a read never shifts what it returns', async () => {
  const d = fresh()
  let x = 3
  const rand = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  await seed(d, 80, rand, 60, 0.9) // most sessions skipped: the read goes many pages deep
  const before = await reference('leg-press', 2, d)
  const reading = exerciseHistory('leg-press', 2, d)
  // Another tab writes while the read is under way.
  const writing = Promise.all([
    d.sets.add({
      id: 'late',
      sessionId: 's0',
      exerciseId: 'leg-press',
      slotId: 'slot-0',
      order: 999,
      kind: 'work',
      kg: 99,
      reps: 1,
      sec: null,
      rir: null,
      doneAt: Date.UTC(2030, 0, 1),
    }),
    d.sets.where('sessionId').equals('s5').delete(),
  ])
  const [got] = await Promise.all([reading, writing])
  expect(got).toEqual(before) // one consistent snapshot, from before the writes
})

test('one exercise in two slots of a session: the same set order (and rating) as the full read', async () => {
  const d = fresh()
  const t = Date.UTC(2026, 0, 5)
  await d.sessions.add({
    id: 'x',
    planId: 'p',
    dayId: 'd1',
    dayIndex: 0,
    kind: 'full_a',
    status: 'done',
    startedAt: t,
    endedAt: t + 3_600_000,
    block: 0,
    week: 0,
    deload: false,
    atHome: null,
    atHomeExtras: [],
    items: [],
    // Swapped in twice: slot s0 rated it easy, slot s1 (logged later) a fail.
    effort: { 's0|leg-press': 'easy', 's1|leg-press': 'fail' },
    restEndsAt: null,
    restTotalSec: 0,
    lastActivityAt: t,
  })
  // Keys chosen so key order and time order disagree (real keys are random UUIDs).
  const set = (id: string, slotId: string, order: number, at: number): SetLog => ({
    id,
    sessionId: 'x',
    exerciseId: 'leg-press',
    slotId,
    order,
    kind: 'work',
    kg: 50,
    reps: 8,
    sec: null,
    rir: null,
    doneAt: t + at,
  })
  await d.sets.bulkAdd([
    set('a0', 's0', 0, 1),
    set('a1', 's0', 1, 2),
    set('z0', 's1', 0, 3),
    set('z1', 's1', 1, 4),
  ])
  for (const limit of [1, 2])
    expect(await exerciseHistory('leg-press', limit, d)).toEqual(
      await reference('leg-press', limit, d),
    )
})

test('a deep read (a long run of deload sessions) stays linear: about one full read', async () => {
  const d = fresh()
  let x = 11
  const rand = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  await seed(d, 300, rand, 16, 0.97) // nearly every session skipped: the walk goes to the end
  const best = async (f: () => Promise<unknown>) => {
    let min = Infinity
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now()
      await f()
      min = Math.min(min, performance.now() - t0)
    }
    return min
  }
  await exerciseHistory('leg-press', 2, d)
  const deep = await best(() => exerciseHistory('leg-press', 2, d))
  const full = await best(() => reference('leg-press', 2, d))
  expect(await exerciseHistory('leg-press', 2, d)).toEqual(await reference('leg-press', 2, d))
  // Linear: a small constant over one full read. Offset paging was ~100× here, and growing with
  // the square of the history (pass 63).
  expect(deep).toBeLessThan(full * 10)
}, 120_000)

test('a realistic 4-day split (each lift in a quarter of the sessions, full session rows) beats the full read', async () => {
  const d = fresh()
  const lifts = ['leg-press', 'barbell-bench-press', 'lat-pulldown', 'romanian-deadlift']
  const rows: SessionRow[] = []
  const sets: SetLog[] = []
  let t = Date.UTC(2023, 0, 2)
  for (let i = 0; i < 600; i++) {
    const id = `s${String(i)}`
    const lift = lifts[i % 4] ?? 'leg-press' // a 4-day split: each lift once a week
    // A full session row: what every stored session carries (items with prescriptions, efforts).
    const items = Array.from({ length: 5 }, (_, k) => ({
      slotId: `slot-${String(k)}`,
      exerciseId: k === 0 ? lift : `other-${String(k)}`,
      region: 'quads',
      role: 'main',
      prescription: { type: 'compound', sets: 4, range: [6, 10], rir: 2, restSec: 120 },
      target: { kg: 60, value: 8, rule: 'hold', params: { why: 'confirm' } },
      extraSets: 0,
    }))
    rows.push({
      id,
      planId: 'p',
      dayId: `d${String(i % 4)}`,
      dayIndex: i % 4,
      kind: 'full_a',
      status: 'done',
      startedAt: t,
      endedAt: t + 3_600_000,
      block: 0,
      week: 0,
      deload: false,
      atHome: null,
      atHomeExtras: [],
      items: items as unknown as SessionRow['items'],
      effort: { [`slot-0|${lift}`]: 'right' },
      restEndsAt: null,
      restTotalSec: 0,
      lastActivityAt: t,
    })
    for (let j = 0; j < 4; j++)
      sets.push({
        id: `${id}-${String(j)}`,
        sessionId: id,
        exerciseId: lift,
        slotId: 'slot-0',
        order: j,
        kind: 'work',
        kg: 60,
        reps: 8,
        sec: null,
        rir: 2,
        doneAt: t + j * 60_000,
      })
    t += 2 * 86_400_000
  }
  await d.sessions.bulkAdd(rows)
  await d.sets.bulkAdd(sets)
  const best = async (f: () => Promise<unknown>) => {
    let min = Infinity
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now()
      await f()
      min = Math.min(min, performance.now() - t0)
    }
    return min
  }
  await exerciseHistory('leg-press', 2, d)
  await reference('leg-press', 2, d)
  expect(await exerciseHistory('leg-press', 2, d)).toEqual(await reference('leg-press', 2, d))
  // Reading every session up front was 1.5× slower than the full read here (pass 64).
  expect(await best(() => exerciseHistory('leg-press', 2, d))).toBeLessThan(
    await best(() => reference('leg-press', 2, d)),
  )
}, 120_000)

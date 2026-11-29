// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { REGIONS } from '../data/regions.ts'
import { makeProfile, SOME_FACTS } from '../test/fixtures.ts'
import type { Plan, Profile, RegionId, SessionMinutes } from '../types.ts'
import { candidates, exercise } from './candidates.ts'
import { contextFrom } from './context.ts'
import { explainReason } from './explain.ts'
import { generatePlan } from './generate.ts'
import { pairRoundMinutes, setMinutes } from './prescribe.ts'
import { sessionPlan } from './session.ts'
import {
  afterSet,
  competes,
  needsWeights,
  pairUp,
  practical,
  supersetsAllowed,
  supersetTag,
  type PairableSlot,
} from './superset.ts'

const gen = (p: Profile) => generatePlan(p, { id: 'p', now: 0 })
const pairsIn = (plan: Plan) => plan.days.flatMap((d) => d.slots.filter((s) => s.pair))
const slot = (region: RegionId, role: PairableSlot['role'] = 'accessory'): PairableSlot => ({
  region,
  role,
  type: role === 'main' ? 'heavy' : 'isolation',
})

describe('pairUp', () => {
  test('prefers antagonists, keeps order, and never pairs competing muscles', () => {
    const slots = [slot('biceps'), slot('delt_side'), slot('triceps_long'), slot('quads')]
    // biceps skips side delts for its antagonist; side delts then takes the legs.
    expect(pairUp(slots)).toEqual([
      [0, 2],
      [1, 3],
    ])
    expect(pairUp([slot('quads'), slot('hamstrings_knee'), slot('calves')])).toEqual([[0, 2]])
    expect(pairUp([slot('chest_mid'), slot('triceps_short')])).toEqual([])
  })

  test('two loaded compounds are never paired (two stations at once on a busy floor)', () => {
    const compound = (region: RegionId): PairableSlot => ({
      region,
      role: 'secondary',
      type: 'compound',
    })
    expect(pairUp([compound('chest_mid'), compound('upper_back')])).toEqual([])
    expect(pairUp([compound('chest_mid'), slot('upper_back')])).toEqual([[0, 1]])
    expect(
      pairUp([compound('chest_mid'), { region: 'lats', role: 'secondary', type: 'bodyweight' }]),
    ).toEqual([[0, 1]])
  })

  test('at home at least one half is unloaded (one set of adjustable dumbbells)', () => {
    const loaded = slot('chest_mid')
    const pushup: PairableSlot = { region: 'lats', role: 'secondary', type: 'bodyweight' }
    const plank: PairableSlot = { region: 'abs', role: 'accessory', type: 'timed' }
    expect(practical(loaded, slot('upper_back'), 'home')).toBe(false)
    expect(practical(loaded, pushup, 'home')).toBe(true)
    expect(practical(loaded, plank, 'home')).toBe(true)
    expect(practical(loaded, slot('upper_back'), 'gym')).toBe(true)
    expect(pairUp([loaded, slot('upper_back')], 'home')).toEqual([])
  })

  test('every session pair is practical for the kit it is trained with', () => {
    for (const equipment of ['gym', 'home', 'bodyweight'] as const)
      for (const daysPerWeek of [2, 3, 4, 5])
        for (const sessionMinutes of [30, 45] as const) {
          const profile = makeProfile({
            equipment,
            daysPerWeek,
            sessionMinutes,
            experience: 'intermediate',
          })
          const plan = gen(profile)
          for (const day of plan.days)
            for (const override of [undefined, 'home', 'bodyweight'] as const) {
              const base = override ?? equipment
              const today = sessionPlan(plan, day, profile, {
                week: 0,
                deload: false,
                ...(override ? { equipment: { base: override, extras: [] } } : {}),
              })
              for (const a of today.items) {
                if (!a.superset) continue
                const b = today.items.find((x) => x.superset === a.superset && x !== a)
                if (!b) throw new Error('half a pair in a session')
                const ps = (x: typeof a) => ({
                  region: x.region,
                  role: x.role,
                  type: x.prescription.type,
                  loaded: needsWeights(exercise(x.exerciseId)),
                })
                expect(practical(ps(a), ps(b), base)).toBe(true)
              }
            }
        }
  })

  test('at home, the kit decides what is loaded: carries need dumbbells, bands do not', () => {
    expect(needsWeights(exercise('farmer-carry'))).toBe(true)
    expect(needsWeights({ equipment: ['band'] })).toBe(false)
    expect(needsWeights({ equipment: [] })).toBe(false)
    const carry: PairableSlot = {
      region: 'forearms',
      role: 'accessory',
      type: 'timed',
      loaded: true,
    }
    const band: PairableSlot = {
      region: 'delt_rear',
      role: 'accessory',
      type: 'isolation',
      loaded: false,
    }
    expect(practical(slot('chest_mid'), carry, 'home')).toBe(false)
    expect(practical(slot('chest_mid'), band, 'home')).toBe(true)
  })

  test('heavy main lifts are never paired', () => {
    expect(pairUp([slot('quads', 'main'), slot('lats')])).toEqual([])
    expect(pairUp([{ region: 'quads', role: 'secondary', type: 'heavy' }, slot('lats')])).toEqual(
      [],
    )
  })

  test('the zone table covers every region', () => {
    for (const r of REGIONS) expect(competes(r.id, r.id)).toBe(true)
  })

  test('a round is quicker than the same sets done straight, and rests the longer of the two', () => {
    const a = { type: 'compound' as const, uni: false }
    const b = { type: 'isolation' as const, uni: false }
    const round = pairRoundMinutes(a, b, 'muscle', 45)
    const straight = setMinutes('compound', 'muscle', 45) + setMinutes('isolation', 'muscle', 45)
    expect(round).toBeLessThan(straight)
    // Each muscle still rests at least its own prescription between its sets.
    expect(round - 0.6).toBeGreaterThanOrEqual(105 / 60)
  })
})

describe('supersets in generated plans (ADR-025)', () => {
  test('short sessions use them and explain them; longer sessions never do', () => {
    for (const minutes of [30, 45] as SessionMinutes[]) {
      const plan = gen(makeProfile({ sessionMinutes: minutes, experience: 'intermediate' }))
      expect(pairsIn(plan).length).toBeGreaterThan(0)
      const reason = plan.reasons.find((r) => r.id === 'supersets')
      expect(reason).toBeDefined()
      if (reason) {
        expect(explainReason(reason, SOME_FACTS).body).toMatch(/full rest/)
        // The count states the real range across the week's days, never a rounded average.
        const perDay = plan.days.map((d) => d.slots.filter((x) => x.pair).length / 2)
        const [lo, hi] = [Math.min(...perDay), Math.max(...perDay)]
        const unit = hi === 1 ? 'pair' : 'pairs'
        const expected =
          lo === hi
            ? `${String(hi)} ${unit}`
            : lo === 0
              ? `Up to ${String(hi)} ${unit}`
              : `${String(lo)}–${String(hi)} ${unit}`
        expect(explainReason(reason, SOME_FACTS).body.startsWith(`${expected} per session`)).toBe(
          true,
        )
      }
    }
    for (const minutes of [60, 75, 90] as SessionMinutes[]) {
      const plan = gen(makeProfile({ sessionMinutes: minutes, experience: 'advanced' }))
      expect(pairsIn(plan)).toEqual([])
      expect(plan.reasons.some((r) => r.id === 'supersets')).toBe(false)
    }
  })

  test('off in pregnancy and for 65+', () => {
    const health = makeProfile().health
    const pregnant = makeProfile({
      sessionMinutes: 30,
      health: { ...health, pregnant: true, clearanceAdvised: true, clearedAt: 1 },
    })
    expect(supersetsAllowed(contextFrom(pregnant))).toBe(false)
    expect(pairsIn(gen(pregnant))).toEqual([])
    const senior = makeProfile({ sessionMinutes: 30, age: 70 })
    expect(pairsIn(gen(senior))).toEqual([])
    expect(supersetsAllowed(contextFrom(makeProfile({ sessionMinutes: 30, age: 55 })))).toBe(true)
  })

  test('the session carries pairs, and drops a pair whose partner is skipped today', () => {
    const profile = makeProfile({ sessionMinutes: 45, experience: 'intermediate' })
    const plan = gen(profile)
    const day = plan.days.find((d) => d.slots.some((s) => s.pair))
    if (!day) throw new Error('expected a superset day')
    const today = sessionPlan(plan, day, profile, { week: 0, deload: false })
    for (const s of day.slots.filter((x) => x.pair))
      expect(today.items.find((i) => i.slotId === s.id)?.superset).toBe(s.pair)

    // Pair one region nothing in a bodyweight kit can train with one that can, then train at home.
    const bw = contextFrom({ ...profile, equipment: 'bodyweight', extras: [] })
    const none = REGIONS.find((r) => candidates(r.id, 'accessory', bw).length === 0)
    const some = REGIONS.find(
      (r) =>
        candidates(r.id, 'accessory', bw).length > 0 &&
        none !== undefined &&
        !competes(r.id, none.id),
    )
    if (!none || !some) throw new Error('fixture regions')
    const gymPick = (r: RegionId) => candidates(r, 'accessory', contextFrom(profile))[0]?.id ?? ''
    const mixed = {
      ...day,
      slots: [
        {
          id: 'x1',
          region: none.id,
          role: 'accessory' as const,
          sets: 3,
          exerciseId: gymPick(none.id),
          pair: 'A',
        },
        {
          id: 'x2',
          region: some.id,
          role: 'accessory' as const,
          sets: 3,
          exerciseId: gymPick(some.id),
          pair: 'A',
        },
      ],
    }
    const home = sessionPlan(plan, mixed, profile, {
      week: 0,
      deload: false,
      equipment: { base: 'bodyweight', extras: [] },
    })
    expect(home.skipped).toEqual([none.id])
    expect(home.items).toHaveLength(1)
    expect(home.items[0]?.superset).toBeUndefined()
  })
})

describe('afterSet (logger flow)', () => {
  const pair = (a1: number, a2: number, planned = 3) => [
    { slotId: 'a1', superset: 'A', restSec: 60, done: a1, planned },
    { slotId: 'a2', superset: 'A', restSec: 90, done: a2, planned },
    { slotId: 'solo', restSec: 120, done: 0, planned: 3 },
  ]

  test('A1 → A2 with no rest, then one rest of the longer prescription, then back to A1', () => {
    expect(afterSet(pair(1, 0), 'a1')).toEqual({ restSec: 0, next: 'a2' })
    expect(afterSet(pair(1, 1), 'a2')).toEqual({ restSec: 90, next: 'a1' })
    expect(afterSet(pair(3, 2), 'a1')).toEqual({ restSec: 0, next: 'a2' })
  })

  test('once the partner is finished, or outside a pair, rest as prescribed', () => {
    expect(afterSet(pair(3, 3), 'a2')).toEqual({ restSec: 90, next: null })
    expect(afterSet(pair(4, 3, 3), 'a1')).toEqual({ restSec: 60, next: null })
    expect(afterSet(pair(0, 0), 'solo')).toEqual({ restSec: 120, next: null })
  })

  test('if the user ran ahead on one half, the next round starts on the one behind', () => {
    // A2 done twice, A1 just did its first: rest, then A1 again to catch up.
    expect(afterSet(pair(1, 2), 'a1')).toEqual({ restSec: 90, next: 'a1' })
  })

  test('tags follow session order', () => {
    const items = pair(0, 0)
    expect(supersetTag(items, 'a1')).toBe('A1')
    expect(supersetTag(items, 'a2')).toBe('A2')
    expect(supersetTag(items, 'solo')).toBeNull()
  })
})

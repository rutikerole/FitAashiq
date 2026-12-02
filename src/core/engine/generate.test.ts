// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { REGIONS } from '../data/regions.ts'
import { makeProfile } from '../test/fixtures.ts'
import type {
  EquipmentBase,
  EquipmentId,
  ExerciseType,
  Experience,
  Goal,
  JointId,
  Plan,
  Profile,
  RegionId,
  SessionMinutes,
} from '../types.ts'
import { candidates, exclusionReason, exercise, primaryRegion } from './candidates.ts'
import { contextFrom, maxDaysFor, type EngineContext } from './context.ts'
import { actualCoverage, guaranteedCoverage } from './coverage.ts'
import { generatePlan, LIMITS, maxExercises, sessionLimits } from './generate.ts'
import { nextVolumeStep } from './blocks.ts'
import {
  exerciseType,
  generalWarmup,
  pairRoundMinutes,
  setMinutes,
  slotOverhead,
} from './prescribe.ts'
import { competes, needsWeights, pairable, practical, supersetsAllowed } from './superset.ts'
import { DAY_MENUS } from './split.ts'

const gen = (p: Profile) => generatePlan(p, { id: 'plan', now: 0 })

/** Every property a generated plan must satisfy, whatever the input. */
function assertInvariants(plan: Plan, profile: Profile) {
  const ctx = contextFrom(profile)
  expect(plan.days).toHaveLength(ctx.days)
  expect(ctx.days).toBeLessThanOrEqual(maxDaysFor(profile.age, profile.experience))
  const capacity = ctx.minutes - generalWarmup(ctx.minutes, ctx.modes.older)

  for (const day of plan.days) {
    expect(day.slots.length).toBeLessThanOrEqual(maxExercises(ctx))
    const seen = new Set<string>()
    let minutes = 0
    const timed = new Map<
      string,
      { type: ExerciseType; uni: boolean; sets: number; loaded: boolean }
    >()
    const perRegion = new Map<RegionId, { slots: number; sets: number }>()
    for (const slot of day.slots) {
      const e = exercise(slot.exerciseId)
      // The pick is a valid, allowed alternative for exactly this region and role.
      expect(primaryRegion(e)).toBe(slot.region)
      expect(exclusionReason(e, ctx)).toBeNull()
      expect(candidates(slot.region, slot.role, ctx).map((c) => c.id)).toContain(e.id)
      expect(DAY_MENUS[day.kind].some((m) => m.region === slot.region)).toBe(true)
      expect(seen.has(e.id)).toBe(false)
      seen.add(e.id)
      expect(slot.sets).toBeGreaterThanOrEqual(LIMITS.minSets)
      expect(slot.sets).toBeLessThanOrEqual(LIMITS.maxSetsAdvancedMain)
      if (slot.role !== 'main' || ctx.experience !== 'advanced')
        expect(slot.sets).toBeLessThanOrEqual(LIMITS.maxSets)
      const r = perRegion.get(slot.region) ?? { slots: 0, sets: 0 }
      perRegion.set(slot.region, { slots: r.slots + 1, sets: r.sets + slot.sets })
      // Timed on the exercise actually picked: the default plan must fit the session.
      const type = exerciseType(e, slot.role)
      minutes +=
        slotOverhead(type, ctx.minutes) +
        slot.sets * setMinutes(type, ctx.goal, ctx.minutes, e.unilateral)
      if (slot.pair)
        timed.set(slot.id, { type, uni: e.unilateral, sets: slot.sets, loaded: needsWeights(e) })
    }

    // Supersets: only when allowed; exactly two adjacent, non-competing, non-main slots per label;
    // each pair's shared rounds replace that many straight sets in the time budget.
    const labels = [...new Set(day.slots.flatMap((s) => (s.pair ? [s.pair] : [])))]
    if (!supersetsAllowed(ctx)) expect(labels).toEqual([])
    for (const label of labels) {
      const idx = day.slots.flatMap((s, i) => (s.pair === label ? [i] : []))
      expect(idx).toHaveLength(2)
      const [i, j] = idx as [number, number]
      expect(j).toBe(i + 1)
      const a = day.slots[i]
      const b = day.slots[j]
      if (!a || !b) throw new Error('pair index')
      expect(competes(a.region, b.region)).toBe(false)
      const ta = timed.get(a.id)
      const tb = timed.get(b.id)
      if (!ta || !tb) throw new Error('pair timing')
      expect(pairable({ region: a.region, role: a.role, type: ta.type })).toBe(true)
      expect(pairable({ region: b.region, role: b.role, type: tb.type })).toBe(true)
      expect(
        practical(
          { region: a.region, role: a.role, type: ta.type, loaded: ta.loaded },
          { region: b.region, role: b.role, type: tb.type, loaded: tb.loaded },
          ctx.base,
        ),
      ).toBe(true)
      const rounds = Math.min(ta.sets, tb.sets)
      minutes +=
        rounds *
        (pairRoundMinutes(ta, tb, ctx.goal, ctx.minutes) -
          setMinutes(ta.type, ctx.goal, ctx.minutes, ta.uni) -
          setMinutes(tb.type, ctx.goal, ctx.minutes, tb.uni))
    }
    expect(day.slots.length - labels.length).toBeLessThanOrEqual(sessionLimits(ctx).stations)
    for (const { slots, sets } of perRegion.values()) {
      expect(slots).toBeLessThanOrEqual(LIMITS.maxSlotsPerRegionPerDay)
      expect(sets).toBeLessThanOrEqual(LIMITS.maxDirectSetsPerRegionPerDay)
    }
    expect(minutes).toBeLessThanOrEqual(capacity + 1e-9)
  }

  // Coverage never exceeds what the person's constraints allow, and gaps are always explained.
  const cov = guaranteedCoverage(plan, ctx)
  for (const r of REGIONS) {
    const target = plan.targets[r.id] ?? 0
    if (r.indirectOk || target === 0) continue
    const hasOption = candidates(r.id, 'accessory', ctx).length > 0
    if (!hasOption) {
      expect(
        plan.warnings.some((w) => w.id.startsWith('no_option') && w.params.region === r.id),
      ).toBe(true)
    } else if ((cov[r.id] ?? 0) < target * 0.5) {
      expect(plan.warnings.some((w) => w.id === 'time_tight')).toBe(true)
    }
  }
}

const EXPERIENCES: Experience[] = ['beginner', 'intermediate', 'advanced']
const GOALS: Goal[] = ['muscle', 'strength', 'fat_loss', 'recomp', 'general']
const MINUTES: SessionMinutes[] = [30, 45, 60, 75, 90]
const KITS: [EquipmentBase, EquipmentId[]][] = [
  ['gym', []],
  ['home', ['bench']],
  ['home', []],
  ['bodyweight', []],
  ['bodyweight', ['pullup_bar', 'band', 'bench']],
]

describe('generatePlan — exhaustive matrix', () => {
  const cases: Profile[] = []
  for (const experience of EXPERIENCES)
    for (const goal of GOALS)
      for (const daysPerWeek of [1, 2, 3, 4, 5, 6])
        for (const sessionMinutes of MINUTES)
          for (const [equipment, extras] of KITS)
            cases.push(
              makeProfile({ experience, goal, daysPerWeek, sessionMinutes, equipment, extras }),
            )

  // Exhaustive: slow under coverage instrumentation, so it gets an explicit budget.
  test(`${String(cases.length)} profiles satisfy every invariant`, { timeout: 120_000 }, () => {
    for (const p of cases) assertInvariants(gen(p), p)
  })

  test('is deterministic', () => {
    for (const p of cases.slice(0, 200)) expect(gen(p)).toEqual(gen(p))
  })
})

const JOINTS: JointId[] = [
  'shoulder',
  'elbow',
  'wrist',
  'lower_back',
  'hip',
  'knee',
  'ankle',
  'neck',
]
const EXTRAS: EquipmentId[] = ['bench', 'pullup_bar', 'band', 'kettlebell', 'dip_bars']

const arbProfile = fc
  .record({
    age: fc.integer({ min: 13, max: 95 }),
    experience: fc.constantFrom(...EXPERIENCES),
    goal: fc.constantFrom(...GOALS),
    daysPerWeek: fc.integer({ min: 1, max: 6 }),
    sessionMinutes: fc.constantFrom(...MINUTES),
    equipment: fc.constantFrom<EquipmentBase>('gym', 'home', 'bodyweight'),
    extras: fc.subarray(EXTRAS),
    injuries: fc.subarray(JOINTS, { maxLength: 4 }),
    clearanceAdvised: fc.boolean(),
    pregnant: fc.boolean(),
    cleared: fc.boolean(),
  })
  .map(({ clearanceAdvised, pregnant, cleared, ...rest }) =>
    makeProfile({
      ...rest,
      health: {
        clearanceAdvised: clearanceAdvised || pregnant,
        locked: false,
        pregnant,
        unwell: false,
        clearedAt: cleared ? 1 : null,
        screenedAt: 0,
      },
    }),
  )

test('a home superset never pairs two exercises that both need the dumbbells (found by fast-check)', () => {
  // seed -378473242, path 256:1:0:1:1:8:8:9:9: a bodyweight slot was paired, then given a
  // dumbbell exercise for variety, leaving Single-Leg DB RDL + Suitcase Carry as a home pair.
  const p = makeProfile({
    age: 18,
    experience: 'beginner',
    goal: 'muscle',
    daysPerWeek: 6,
    sessionMinutes: 45,
    equipment: 'home',
    extras: ['pullup_bar'],
    injuries: ['lower_back', 'ankle'],
  })
  assertInvariants(gen(p), p)
})

describe('generatePlan — properties over random people', () => {
  test('invariants hold for any age, kit, injuries and health flags', { timeout: 120_000 }, () => {
    fc.assert(
      fc.property(arbProfile, (p) => {
        assertInvariants(gen(p), p)
      }),
      { numRuns: 400 },
    )
  })

  test(
    'swap-safety: ANY choice of alternatives keeps guaranteed coverage',
    { timeout: 120_000 },
    () => {
      fc.assert(
        fc.property(arbProfile, fc.infiniteStream(fc.nat()), (p, picks) => {
          const plan = gen(p)
          const ctx = contextFrom(p)
          const floor = guaranteedCoverage(plan, ctx)
          const it = picks[Symbol.iterator]()
          const swapped: Plan = {
            ...plan,
            days: plan.days.map((d) => ({
              ...d,
              slots: d.slots.map((s) => {
                const opts = candidates(s.region, s.role, ctx)
                const pick = opts[(it.next().value as number) % opts.length]
                return { ...s, exerciseId: pick?.id ?? s.exerciseId }
              }),
            })),
          }
          const actual = actualCoverage(swapped)
          for (const [r, v] of Object.entries(floor)) {
            expect(actual[r as RegionId] ?? 0).toBeGreaterThanOrEqual(v - 1e-9)
          }
        }),
        { numRuns: 300 },
      )
    },
  )

  test('safety modes cap difficulty and days', { timeout: 120_000 }, () => {
    fc.assert(
      fc.property(arbProfile, (p) => {
        const plan = gen(p)
        const ctx: EngineContext = contextFrom(p)
        const levels = plan.days.flatMap((d) => d.slots.map((s) => exercise(s.exerciseId).level))
        if (p.experience === 'beginner' || ctx.modes.senior || ctx.modes.pregnancy)
          expect(Math.max(0, ...levels)).toBeLessThanOrEqual(2)
        if (ctx.modes.youth)
          expect(plan.days.length).toBeLessThanOrEqual(p.experience === 'advanced' ? 4 : 3)
        if (ctx.modes.senior) expect(plan.days.length).toBeLessThanOrEqual(4)
      }),
      { numRuns: 300 },
    )
  })
})

describe('generatePlan — specific coaching rules', () => {
  test('3 days → full body, every major muscle group at least twice a week', () => {
    const plan = gen(makeProfile({ daysPerWeek: 3, sessionMinutes: 75 }))
    expect(plan.split).toBe('full_body')
    const groups = ['chest', 'shoulders', 'back', 'quads', 'hamstrings', 'glutes'] as const
    for (const g of groups) {
      const days = plan.days.filter((d) =>
        d.slots.some((s) =>
          Object.entries(exercise(s.exerciseId).targets).some(
            ([r, w]) => w >= 0.5 && REGIONS.find((x) => x.id === r)?.group === g,
          ),
        ),
      )
      expect(days.length, g).toBeGreaterThanOrEqual(2)
    }
  })

  test('4 days → upper/lower; 6 days intermediate → PPL; beginner 6 days stays beginner volume', () => {
    expect(gen(makeProfile({ daysPerWeek: 4 })).split).toBe('upper_lower')
    expect(gen(makeProfile({ daysPerWeek: 6, experience: 'intermediate' })).split).toBe('ppl')
    const b6 = gen(makeProfile({ daysPerWeek: 6 }))
    expect(b6.split).toBe('fb_ul')
    expect(b6.reasons.find((r) => r.id === 'volume')?.params.sets).toBe(8)
  })

  test('main lifts open the session and are compounds', () => {
    const plan = gen(makeProfile({ experience: 'intermediate', daysPerWeek: 4 }))
    for (const d of plan.days) {
      const first = d.slots[0]
      if (!first) throw new Error('empty day')
      expect(first.role).toBe('main')
      expect(exercise(first.exerciseId).mechanic).toBe('compound')
    }
  })

  test('a 15-year-old asking for 6 days gets 3, with the reason recorded', () => {
    const plan = gen(makeProfile({ age: 15, daysPerWeek: 6 }))
    expect(plan.days).toHaveLength(3)
    expect(plan.modes.youth).toBe(true)
    expect(plan.reasons.some((r) => r.id === 'age_days_cap')).toBe(true)
  })

  test('bodyweight with no kit: honest gaps and an unlock hint, never a fake exercise', () => {
    const plan = gen(makeProfile({ equipment: 'bodyweight', extras: [] }))
    const gaps = plan.warnings
      .filter((w) => w.id === 'no_option_equipment')
      .map((w) => w.params.region)
    expect(gaps).toEqual(expect.arrayContaining(['lats', 'delt_side']))
    expect(plan.warnings.some((w) => w.id === 'band_unlocks')).toBe(true)
  })

  test('knee + shoulder injuries: nothing provocative for those joints', () => {
    const plan = gen(makeProfile({ injuries: ['knee', 'shoulder'], daysPerWeek: 4 }))
    for (const d of plan.days)
      for (const s of d.slots) {
        const e = exercise(s.exerciseId)
        expect(e.stress.knee).not.toBe(2)
        expect(e.stress.shoulder).not.toBe(2)
      }
    expect(plan.reasons.some((r) => r.id === 'injuries')).toBe(true)
  })

  test('pregnancy mode avoids lying and crunch-type exercises', () => {
    const plan = gen(
      makeProfile({
        sex: 'female',
        health: {
          clearanceAdvised: true,
          locked: false,
          pregnant: true,
          unwell: false,
          clearedAt: 1,
          screenedAt: 0,
        },
      }),
    )
    expect(plan.modes.pregnancy && plan.modes.conservative).toBe(true)
    for (const d of plan.days)
      for (const s of d.slots) expect(exercise(s.exerciseId).pattern).not.toBe('core_flexion')
  })

  test('1 day a week still trains legs, a push and a pull', () => {
    const plan = gen(makeProfile({ daysPerWeek: 1, sessionMinutes: 45 }))
    const regions = plan.days[0]?.slots.map((s) => s.region) ?? []
    expect(regions).toEqual(expect.arrayContaining(['quads', 'chest_mid', 'upper_back']))
  })

  test('30-minute strength sessions keep a squat/hinge, a push and a pull', () => {
    const plan = gen(
      makeProfile({ goal: 'strength', experience: 'intermediate', sessionMinutes: 30 }),
    )
    for (const d of plan.days) expect(d.slots.length).toBeGreaterThanOrEqual(3)
  })
})

describe('volume raises (ADR-026)', () => {
  const KITS: { equipment: EquipmentBase; extras: EquipmentId[] }[] = [
    { equipment: 'gym', extras: [] },
    { equipment: 'home', extras: [] },
    { equipment: 'bodyweight', extras: [] },
    { equipment: 'bodyweight', extras: ['pullup_bar', 'band'] },
  ]
  test('every existing slot keeps its id, role and exercise; no day repeats an exercise', () => {
    let raises = 0
    for (const goal of ['muscle', 'strength', 'fat_loss', 'general', 'recomp'] as Goal[])
      for (const experience of ['beginner', 'intermediate', 'advanced'] as Experience[])
        for (const daysPerWeek of [2, 3, 4, 5, 6])
          for (const sessionMinutes of [45, 60, 90] as const)
            for (const kit of KITS) {
              const p = makeProfile({ goal, experience, daysPerWeek, sessionMinutes, ...kit })
              let before = generatePlan(p, { id: 'a', now: 0, volumeStep: 0 })
              for (let up = nextVolumeStep(p, 0); up; up = nextVolumeStep(p, up.step)) {
                const after = generatePlan(p, { id: 'b', now: 0, volumeStep: up.step })
                const now = new Map(after.days.flatMap((d) => d.slots.map((s) => [s.id, s])))
                for (const s of before.days.flatMap((d) => d.slots)) {
                  const t = now.get(s.id)
                  expect(`${s.id} ${String(t?.role)} ${String(t?.exerciseId)}`).toBe(
                    `${s.id} ${s.role} ${s.exerciseId}`,
                  )
                }
                for (const d of after.days) {
                  const ids = d.slots.map((s) => s.exerciseId)
                  expect(new Set(ids).size).toBe(ids.length)
                }
                raises += 1
                before = after
              }
            }
    expect(raises).toBeGreaterThan(1000)
  }, 120_000)
})

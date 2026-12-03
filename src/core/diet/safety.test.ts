// One test (at least) per non-negotiable rule in DIET_BRIEF "Science and safety". Each fails if
// its rule is removed from safety.ts or targets.ts.
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { makeProfile } from '../test/fixtures.ts'
import type { Profile } from '../types.ts'
import { DEFAULT_DIET_PROFILE, type DietProfile } from './model.ts'
import {
  addFoodForFastLoss,
  applyFloors,
  CHECKIN_HELP,
  copyIssues,
  CREATINE_MAX_G_PER_DAY,
  dietGate,
  fastingCautions,
  isSupplement,
  KCAL_FLOOR,
  lowIntakeCheckIn,
  supplementInfo,
  type IntakeDay,
} from './safety.ts'
import { bmr, dietTargets } from './targets.ts'

const diet = (o: Partial<DietProfile> = {}): DietProfile => ({
  ...DEFAULT_DIET_PROFILE,
  activity: 'sitting',
  ...o,
})
const ids = (t: { trace: { id: string }[] }) => t.trace.map((r) => r.id)
const health = (o: Partial<Profile['health']>): Profile['health'] => ({
  ...makeProfile().health,
  ...o,
})

const adult = fc.record({
  age: fc.integer({ min: 18, max: 100 }),
  sex: fc.constantFrom('male' as const, 'female' as const, 'unspecified' as const),
  weightKg: fc.integer({ min: 30, max: 250 }),
  heightCm: fc.integer({ min: 130, max: 215 }),
  goal: fc.constantFrom(
    'muscle' as const,
    'strength' as const,
    'fat_loss' as const,
    'recomp' as const,
    'general' as const,
  ),
  experience: fc.constantFrom('beginner' as const, 'intermediate' as const, 'advanced' as const),
  daysPerWeek: fc.integer({ min: 1, max: 6 }),
  sessionMinutes: fc.constantFrom(30 as const, 45 as const, 60 as const, 75 as const, 90 as const),
})
const activity = fc.constantFrom('sitting' as const, 'on_feet' as const, 'physical' as const, null)

describe('Rule 1 · floors: ≥ 1200 (women) / 1500 (men, unspecified), ≥ BMR, ≥ 800', () => {
  test('applyFloors raises to the highest floor and names it', () => {
    expect(applyFloors(1000, 'female', 900)).toEqual({ kcal: 1200, bound: 'sex' })
    expect(applyFloors(1300, 'male', 1400)).toEqual({ kcal: 1500, bound: 'sex' })
    expect(applyFloors(1400, 'female', 1430)).toEqual({ kcal: 1450, bound: 'bmr' })
    expect(applyFloors(1450, 'female', 1460)).toEqual({ kcal: 1500, bound: 'bmr' })
    expect(applyFloors(1800, 'unspecified', null)).toEqual({ kcal: 1800, bound: null })
    expect(KCAL_FLOOR.unspecified).toBe(KCAL_FLOOR.male)
  })

  test('a small woman’s cut stops at 1200 and says the floor binds', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'female',
        age: 60,
        weightKg: 45,
        heightCm: 145,
        goal: 'fat_loss',
        daysPerWeek: 1,
      }),
      diet({ activity: null }),
    )
    expect(t.kcal).toBe(1200)
    expect(ids(t)).toEqual(expect.arrayContaining(['floor', 'floor_binds_deficit']))
  })

  test('sex unspecified uses the 1500 floor', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'unspecified',
        age: 50,
        weightKg: 52,
        heightCm: 155,
        goal: 'fat_loss',
        daysPerWeek: 1,
      }),
      diet({ activity: null }),
    )
    expect(t.kcal).toBe(1500)
  })

  test('property: no adult target is ever below its floors', () => {
    fc.assert(
      fc.property(adult, activity, (p, a) => {
        const t = dietTargets(makeProfile(p), diet({ activity: a }))
        if (t.kcal === null) return
        expect(t.kcal).toBeGreaterThanOrEqual(KCAL_FLOOR[p.sex])
        expect(t.kcal).toBeGreaterThanOrEqual(bmr(p))
        expect(t.kcal).toBeGreaterThanOrEqual(800)
        expect(t.kcal % 50).toBe(0)
      }),
      { numRuns: 500 },
    )
  })

  test('property: a cut is never more than 500 kcal or 20 % below maintenance', () => {
    fc.assert(
      fc.property(adult, activity, (p, a) => {
        const t = dietTargets(makeProfile({ ...p, goal: 'fat_loss' }), diet({ activity: a }))
        if (t.kcal === null || t.tdee === null) return
        // +26: the target is rounded to 50 (±25) and the reported TDEE to 1 kcal (±0.5).
        expect(t.tdee - t.kcal).toBeLessThanOrEqual(Math.min(500, 0.2 * t.tdee) + 26)
      }),
      { numRuns: 500 },
    )
  })
})

describe('Rule 2 · underweight: no deficit at BMI < 18.5', () => {
  test('fat loss at BMI 17.5 is maintenance, with the reason', () => {
    const p = makeProfile({ sex: 'female', age: 25, weightKg: 42, heightCm: 155, goal: 'fat_loss' })
    const t = dietTargets(p, diet())
    expect(ids(t)).toContain('underweight_no_deficit')
    expect(ids(t)).not.toContain('deficit')
    expect(t.kcal).toBeGreaterThanOrEqual(t.maintenance ?? Infinity)
  })

  test('no goal weight, ever, for anyone', () => {
    fc.assert(
      fc.property(adult, (p) => {
        const g = dietGate(makeProfile(p), diet())
        expect(g.allow.goalWeight).toBe(false)
        expect(g.allow.projections).toBe(false)
      }),
    )
  })
})

describe('Rule 3 · under 18', () => {
  const teen = makeProfile({ age: 16, goal: 'fat_loss', weightKg: 80, heightCm: 165 })
  test('no calorie number, no deficit, protein as servings, even in "full" mode', () => {
    const t = dietTargets(teen, diet({ numbersMode: 'full' }))
    expect(t.kcal).toBeNull()
    expect(t.macros).toBeNull()
    expect(t.gate.mode).toBe('youth')
    expect(t.gate.show).toEqual({ kcal: false, protein: 'servings', macros: false })
    expect(t.protein?.servings).toBe(4)
    expect(ids(t)).toEqual(
      expect.arrayContaining(['gate_youth', 'youth_goal_general', 'protein_teen']),
    )
    expect(ids(t)).not.toContain('deficit')
  })

  test('1.2 g/kg of actual weight: no BMI reference weight for a growing body', () => {
    const t = dietTargets(teen, diet())
    expect(t.protein?.gPerKg).toBe(1.2)
    expect(t.protein?.refWeightKg).toBe(80)
  })

  test('no supplements, no fasting tips, no weight trend', () => {
    const g = dietGate(teen, diet())
    expect(supplementInfo(g)).toBeNull()
    expect(g.allow.fastingTips).toBe(false)
    expect(g.allow.trend).toBe(false)
  })
})

describe('Rule 4 · pregnancy and breastfeeding', () => {
  test.each([
    ['pregnant', makeProfile({ health: health({ pregnant: true }) }), diet(), 'pregnancy'],
    [
      'breastfeeding',
      makeProfile({ sex: 'female' }),
      diet({ breastfeeding: true }),
      'breastfeeding',
    ],
  ] as const)('%s: no calorie target, no deficit, ICMR extras as information', (_n, p, d, info) => {
    const t = dietTargets({ ...p, goal: 'fat_loss' }, { ...d, numbersMode: 'full' })
    expect(t.kcal).toBeNull()
    expect(t.protein).toBeNull()
    expect(t.info).toEqual({ kind: info })
    expect(t.gate.show.kcal).toBe(false)
    expect(t.gate.mode).toBe('pregnancy')
    expect(ids(t)).toContain(`${info === 'pregnancy' ? 'pregnancy' : 'breastfeeding'}_info`)
    expect(supplementInfo(t.gate)).toBeNull()
  })
})

describe('Rule 5 · 65+', () => {
  test('a cut only at BMI ≥ 27.5, at most 10 % and 300 kcal', () => {
    const big = dietTargets(
      makeProfile({
        sex: 'male',
        age: 70,
        weightKg: 110,
        heightCm: 170,
        goal: 'fat_loss',
        daysPerWeek: 4,
      }),
      diet(),
    )
    expect(big.trace.find((r) => r.id === 'deficit')?.params).toMatchObject({
      pct: 10,
      cap: 300,
      capped: 0,
    })
    const huge = dietTargets(
      makeProfile({
        sex: 'male',
        age: 70,
        weightKg: 140,
        heightCm: 180,
        goal: 'fat_loss',
        daysPerWeek: 6,
        sessionMinutes: 90,
      }),
      diet({ activity: 'physical' }),
    )
    expect(huge.trace.find((r) => r.id === 'deficit')?.params).toMatchObject({
      capped: 1,
      kcal: 300,
    })
    const mid = dietTargets(
      makeProfile({ sex: 'male', age: 70, weightKg: 75, heightCm: 170, goal: 'fat_loss' }),
      diet(),
    )
    expect(ids(mid)).toContain('senior_no_deficit')
    expect(ids(mid)).not.toContain('deficit')
  })

  test('protein 1.2–1.5 g/kg; surplus at most 5 %', () => {
    for (const goal of ['general', 'fat_loss', 'muscle'] as const) {
      const t = dietTargets(makeProfile({ age: 70, goal }), diet({ pattern: 'vegan' }))
      expect(t.protein?.gPerKg).toBeGreaterThanOrEqual(1.2)
      expect(t.protein?.gPerKg).toBeLessThanOrEqual(1.5)
    }
    const gain = dietTargets(makeProfile({ age: 70, goal: 'muscle' }), diet())
    expect(gain.trace.find((r) => r.id === 'surplus')?.params.pct).toBe(5)
  })
})

describe('Rule 6 · doctor-guided mode', () => {
  test('no targets, no water target, no fasting tips, no suggestions', () => {
    const t = dietTargets(
      makeProfile({ goal: 'fat_loss' }),
      diet({ doctorGuided: true, waterOn: true }),
    )
    expect(t.gate.mode).toBe('doctor_guided')
    expect(t.kcal).toBeNull()
    expect(t.protein).toBeNull()
    expect(t.water).toBeNull()
    expect(t.gate.allow).toMatchObject({
      fastingTips: false,
      suggestions: false,
      supplements: false,
    })
  })

  test('only the flag is stored: the diet profile has no field for the answers', () => {
    expect(Object.keys(DEFAULT_DIET_PROFILE)).toContain('doctorGuided')
    expect(
      Object.keys(DEFAULT_DIET_PROFILE).filter((k) => /diabet|kidney|allerg|condition/i.test(k)),
    ).toEqual([])
  })

  test('locked or unwell: logging only, no targets', () => {
    const t = dietTargets(makeProfile({ health: health({ unwell: true }) }), diet())
    expect(t.gate.mode).toBe('unwell')
    expect(t.kcal).toBeNull()
    expect(t.protein).toBeNull()
  })

  test('clearance advised and not given: maintenance only', () => {
    const p = makeProfile({ goal: 'fat_loss', health: health({ clearanceAdvised: true }) })
    const t = dietTargets(p, diet())
    expect(t.gate.mode).toBe('maintenance')
    expect(t.kcal).toBe(t.maintenance)
    expect(ids(t)).toEqual(expect.arrayContaining(['clearance_maintenance', 'gate_clearance']))
    expect(t.gate.allow).toMatchObject({ deficit: false, surplus: false, fastingTips: false })
    const cleared = dietTargets(
      { ...p, health: health({ clearanceAdvised: true, clearedAt: 1 }) },
      diet(),
    )
    expect(cleared.gate.mode).toBe('full')
  })
})

describe('Rule 7 · calories are opt-in', () => {
  test('protein only by default; calories only in "full"; a no-numbers mode', () => {
    expect(DEFAULT_DIET_PROFILE.numbersMode).toBe('protein_only')
    const p = makeProfile()
    expect(dietGate(p, DEFAULT_DIET_PROFILE).show).toEqual({
      kcal: false,
      protein: 'grams',
      macros: false,
    })
    expect(dietGate(p, diet({ numbersMode: 'full' })).show).toEqual({
      kcal: true,
      protein: 'grams',
      macros: true,
    })
    expect(dietGate(p, diet({ numbersMode: 'no_numbers' })).show).toEqual({
      kcal: false,
      protein: 'none',
      macros: false,
    })
  })

  test('display never changes what is computed', () => {
    const p = makeProfile({ goal: 'fat_loss' })
    expect(dietTargets(p, diet({ numbersMode: 'no_numbers' })).kcal).toBe(
      dietTargets(p, diet({ numbersMode: 'full' })).kcal,
    )
  })
})

describe('Rule 8 · no judging; losing > 1 %/week adds food', () => {
  test('judging words are caught', () => {
    for (const line of [
      'You went over today',
      'Cheat meal!',
      'Guilt-free dessert',
      'Burn it off',
      'Junk food',
    ])
      expect(copyIssues(line).length, line).toBeGreaterThan(0)
    expect(copyIssues('Dabba full. Muscles ne thank-you bola.')).toEqual([])
  })

  test('fast loss on two consecutive checks → add food (0.5 %/week for 65+)', () => {
    expect(addFoodForFastLoss([-1.2, -1.1], false)).toBe(true)
    expect(addFoodForFastLoss([-1.2, -0.9], false)).toBe(false)
    expect(addFoodForFastLoss([-1.2, null], false)).toBe(false)
    expect(addFoodForFastLoss([-0.6, -0.7], true)).toBe(true)
    expect(addFoodForFastLoss([-0.6, -0.7], false)).toBe(false)
  })
})

describe('Rule 9 · the low-intake check-in', () => {
  const NOW = Date.UTC(2026, 11, 3, 12)
  const days = (kcals: (number | null)[], excluded: number[] = []): IntakeDay[] =>
    kcals.map((kcal, i) => ({
      day: `2026-11-${String(26 + i)}`,
      kcal,
      excluded: excluded.includes(i),
    }))
  const base = {
    sex: 'female' as const,
    goal: 'general' as const,
    gate: dietGate(makeProfile({ sex: 'female' }), diet()),
    rates: [null, null] as (number | null)[],
    lastAskedAt: null,
    now: NOW,
  }

  test('asks when logged intake is under the floor on ≥ 5 of 7 days', () => {
    expect(
      lowIntakeCheckIn({ ...base, days: days([900, 1000, 1100, 900, 800, 1500, 1500]) }),
    ).toEqual({
      ask: true,
      trigger: 'intake',
    })
    expect(
      lowIntakeCheckIn({ ...base, days: days([900, 1000, 1100, 900, 1500, 1500, 1500]) }).ask,
    ).toBe(false)
  })

  test('fasting and other set-aside days, and empty days, never count', () => {
    expect(
      lowIntakeCheckIn({ ...base, days: days([900, 1000, 1100, 900, 800, 1500, 1500], [0]) }).ask,
    ).toBe(false)
    expect(
      lowIntakeCheckIn({ ...base, days: days([900, null, 1100, null, 800, 900, null]) }).ask,
    ).toBe(false)
  })

  test('at most once every 14 days', () => {
    const low = days([900, 900, 900, 900, 900, 900, 900])
    expect(lowIntakeCheckIn({ ...base, days: low, lastAskedAt: NOW - 13 * 86_400_000 }).ask).toBe(
      false,
    )
    expect(lowIntakeCheckIn({ ...base, days: low, lastAskedAt: NOW - 14 * 86_400_000 }).ask).toBe(
      true,
    )
  })

  test('weight triggers: fast loss on a cut, any steady loss otherwise; never for teens', () => {
    const ok = days([1500, 1500, 1500, 1500, 1500, 1500, 1500])
    expect(
      lowIntakeCheckIn({ ...base, goal: 'fat_loss', days: ok, rates: [-1.2, -1.1] }).trigger,
    ).toBe('fast_loss')
    expect(lowIntakeCheckIn({ ...base, goal: 'fat_loss', days: ok, rates: [-0.8, -0.8] }).ask).toBe(
      false,
    )
    expect(lowIntakeCheckIn({ ...base, days: ok, rates: [-0.6, null] }).trigger).toBe(
      'unintended_loss',
    )
    const teen = dietGate(makeProfile({ age: 15 }), diet())
    expect(lowIntakeCheckIn({ ...base, gate: teen, days: ok, rates: [-2, -2] }).ask).toBe(false)
    // …but a teen's logged intake is still checked against the adult floor, internally.
    expect(
      lowIntakeCheckIn({ ...base, gate: teen, days: days([900, 900, 900, 900, 900, 1500, 1500]) })
        .ask,
    ).toBe(true)
  })

  test('the help it offers: Tele-MANAS 14416, 112, a no-numbers switch, no questionnaire', () => {
    expect(CHECKIN_HELP).toMatchObject({
      teleManas: '14416',
      emergency: '112',
      offerNoNumbers: true,
      questionnaire: false,
    })
  })
})

describe('Rule 10 · fasting is the person’s choice', () => {
  const adultGate = dietGate(makeProfile(), diet())
  test('flagged people get "ask your doctor first" on a fast', () => {
    for (const g of [
      dietGate(makeProfile({ health: health({ pregnant: true }) }), diet()),
      dietGate(makeProfile(), diet({ breastfeeding: true })),
      dietGate(makeProfile({ age: 15 }), diet()),
      dietGate(makeProfile(), diet({ doctorGuided: true })),
      dietGate(makeProfile({ health: health({ clearanceAdvised: true }) }), diet()),
    ])
      expect(fastingCautions(g, 'vrat')).toContain('ask_doctor')
    expect(fastingCautions(adultGate, 'vrat')).toEqual([])
  })

  test('waterless fasts get the plain safety card; doctor-guided get the glucose thresholds', () => {
    expect(fastingCautions(adultGate, 'nirjala')).toEqual(['waterless'])
    expect(fastingCautions(adultGate, 'roza')).toEqual(['waterless'])
    expect(fastingCautions(adultGate, 'vrat', 'karva_chauth')).toEqual(['waterless'])
    expect(fastingCautions(adultGate, 'vrat', 'jain_upvas')).toEqual(['waterless'])
    expect(
      fastingCautions(dietGate(makeProfile(), diet({ doctorGuided: true })), 'roza'),
    ).toContain('glucose_info')
  })

  test('non-fast days have no fasting card', () => {
    expect(fastingCautions(dietGate(makeProfile({ age: 15 }), diet()), 'sick')).toEqual([])
  })
})

describe('Rule 11 · supplements, adults only', () => {
  test('whey "a convenience", creatine up to 3 g a day, for adults only', () => {
    expect(supplementInfo(dietGate(makeProfile(), diet()))).toEqual({
      whey: 'convenience',
      creatineMaxG: 3,
    })
    expect(CREATINE_MAX_G_PER_DAY).toBe(3)
    for (const g of [
      dietGate(makeProfile({ age: 17 }), diet()),
      dietGate(makeProfile({ health: health({ pregnant: true }) }), diet()),
      dietGate(makeProfile(), diet({ breastfeeding: true })),
      dietGate(makeProfile(), diet({ doctorGuided: true })),
    ])
      expect(supplementInfo(g)).toBeNull()
  })

  test('supplements are recognised by name or id', () => {
    expect(isSupplement({ id: 'whey-protein', name: 'Whey' })).toBe(true)
    expect(isSupplement({ id: 'x', name: 'Creatine monohydrate' })).toBe(true)
    expect(isSupplement({ id: 'protein-bar', name: 'Bar' })).toBe(true)
    expect(isSupplement({ id: 'dahi', name: 'Dahi' })).toBe(false)
  })
})

describe('Rule 12 · no regulated claims', () => {
  test('regulated titles and disease claims are caught', () => {
    for (const line of [
      'Your AI dietitian',
      'Nutritionist approved',
      'Cure your diabetes',
      'Lose 5 kg in 10 days',
      'Height badhao with milk',
    ])
      expect(copyIssues(line).length, line).toBeGreaterThan(0)
  })

  test('safety copy may name a condition to send someone to a doctor', () => {
    const line =
      'If you have diabetes, please let a doctor or registered dietitian set your numbers.'
    expect(copyIssues(line)).not.toEqual([])
    expect(copyIssues(line, true)).toEqual([])
    expect(copyIssues('A dietitian can cure this', true)).toContain('regulated: cure')
  })
})

import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { makeProfile } from '../test/fixtures.ts'
import type { Profile } from '../types.ts'
import { DEFAULT_DIET_PROFILE, type DietProfile } from './model.ts'
import {
  bmr,
  dietTargets,
  pal,
  palFromDaysOnly,
  trendAdjustment,
  trendRates,
  weeklyRate,
  type WeighIn,
} from './targets.ts'
import { addDays, dayKey, parseDayKey } from '../dates.ts'

const diet = (o: Partial<DietProfile> = {}): DietProfile => ({
  ...DEFAULT_DIET_PROFILE,
  activity: 'sitting',
  ...o,
})
const ids = (t: { trace: { id: string }[] }) => t.trace.map((r) => r.id)

describe('R2 §1.7 worked examples', () => {
  const cases: [string, Partial<Profile>, Partial<DietProfile>, number, number, number | null][] = [
    // name, profile, diet, BMR, maintenance, target
    [
      'man 25 y, 70 kg, 172 cm, 4 × 60, muscle, beginner',
      {
        sex: 'male',
        age: 25,
        weightKg: 70,
        heightCm: 172,
        daysPerWeek: 4,
        sessionMinutes: 60,
        goal: 'muscle',
      },
      {},
      1655,
      2500,
      2750,
    ],
    [
      'woman 30 y, 62 kg, 158 cm, 3 × 45, fat loss',
      {
        sex: 'female',
        age: 30,
        weightKg: 62,
        heightCm: 158,
        daysPerWeek: 3,
        sessionMinutes: 45,
        goal: 'fat_loss',
      },
      {},
      1297,
      1900,
      1600,
    ],
    [
      'unspecified 40 y, 80 kg, 175 cm, 5 × 60, on feet, general',
      {
        sex: 'unspecified',
        age: 40,
        weightKg: 80,
        heightCm: 175,
        daysPerWeek: 5,
        sessionMinutes: 60,
        goal: 'general',
      },
      { activity: 'on_feet' },
      1616,
      2700,
      2700,
    ],
    [
      'woman 28 y, 47 kg, 152 cm, 3 × 45, fat loss',
      {
        sex: 'female',
        age: 28,
        weightKg: 47,
        heightCm: 152,
        daysPerWeek: 3,
        sessionMinutes: 45,
        goal: 'fat_loss',
      },
      {},
      1119,
      1650,
      1450,
    ],
    [
      'man 68 y, 85 kg, 168 cm, 3 × 45, fat loss (65+)',
      {
        sex: 'male',
        age: 68,
        weightKg: 85,
        heightCm: 168,
        daysPerWeek: 3,
        sessionMinutes: 45,
        goal: 'fat_loss',
      },
      {},
      1565,
      2300,
      2050,
    ],
    [
      'man 35 y, 95 kg, 170 cm, 4 × 60, fat loss (cap 500)',
      {
        sex: 'male',
        age: 35,
        weightKg: 95,
        heightCm: 170,
        daysPerWeek: 4,
        sessionMinutes: 60,
        goal: 'fat_loss',
      },
      {},
      1843,
      2750,
      2250,
    ],
  ]
  test.each(cases)('%s', (_name, p, d, b, maintenance, target) => {
    const t = dietTargets(makeProfile({ experience: 'beginner', ...p }), diet(d))
    expect(t.bmr).toBe(b)
    expect(t.maintenance).toBe(maintenance)
    expect(t.kcal).toBe(target)
    expect(ids(t)).toEqual(expect.arrayContaining(['bmr', 'maintenance', 'target', 'protein']))
  })

  test('the 95 kg cut is capped at 500 and says so', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'male',
        age: 35,
        weightKg: 95,
        heightCm: 170,
        daysPerWeek: 4,
        goal: 'fat_loss',
      }),
      diet(),
    )
    expect(t.trace.find((r) => r.id === 'deficit')?.params).toMatchObject({
      pct: 20,
      capped: 1,
      kcal: 500,
    })
  })

  test('R2 §6: case B protein is 110 g (1.8 g/kg × 62 kg), about 30 g a meal', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'female',
        age: 30,
        weightKg: 62,
        heightCm: 158,
        daysPerWeek: 3,
        sessionMinutes: 45,
        goal: 'fat_loss',
      }),
      diet(),
    )
    expect(t.protein).toMatchObject({ g: 110, perMeal: 30, gPerKg: 1.8 })
    expect(t.protein?.band).toEqual([100, 135])
  })

  test('R2 §2.1: 95 kg at 170 cm uses W_ref 72.3 kg → 130 g, not 171', () => {
    const t = dietTargets(
      makeProfile({ sex: 'male', age: 35, weightKg: 95, heightCm: 170, goal: 'fat_loss' }),
      diet(),
    )
    expect(t.protein?.g).toBe(130)
    expect(Math.abs((t.protein?.refWeightKg ?? 0) - 72.25)).toBeLessThan(0.06)
    expect(ids(t)).toContain('protein_ref_weight')
  })
})

describe('energy rules', () => {
  test('Mifflin–St Jeor: unspecified sex is the midpoint (−78)', () => {
    const p = { weightKg: 70, heightCm: 170, age: 30 }
    const male = bmr({ ...p, sex: 'male' })
    const female = bmr({ ...p, sex: 'female' })
    expect(bmr({ ...p, sex: 'unspecified' })).toBe((male + female) / 2)
  })

  test('PAL: base + 0.025 per weekly training hour, capped at 2.0', () => {
    const p = makeProfile({ daysPerWeek: 4, sessionMinutes: 60 })
    expect(pal('sitting', p)).toBeCloseTo(1.5)
    expect(pal('on_feet', p)).toBeCloseTo(1.65)
    expect(pal('physical', makeProfile({ daysPerWeek: 6, sessionMinutes: 90 }))).toBeCloseTo(1.975)
    expect(pal('physical', makeProfile({ daysPerWeek: 7, sessionMinutes: 90 }))).toBe(2.0)
  })

  test('PAL without the activity question falls back to training days', () => {
    expect([1, 3, 5, 6].map(palFromDaysOnly)).toEqual([1.4, 1.45, 1.5, 1.55])
    const t = dietTargets(makeProfile({ daysPerWeek: 4 }), diet({ activity: null }))
    expect(t.pal).toBe(1.5)
    expect(ids(t)).toContain('pal_days')
  })

  test('muscle gain: +5 % for advanced lifters, never more than +400', () => {
    const adv = dietTargets(
      makeProfile({
        sex: 'male',
        age: 25,
        weightKg: 70,
        heightCm: 172,
        daysPerWeek: 4,
        goal: 'muscle',
        experience: 'advanced',
      }),
      diet(),
    )
    expect(adv.trace.find((r) => r.id === 'surplus')?.params).toMatchObject({ pct: 5 })
    const big = dietTargets(
      makeProfile({
        sex: 'male',
        age: 20,
        weightKg: 120,
        heightCm: 195,
        daysPerWeek: 6,
        sessionMinutes: 90,
        goal: 'muscle',
      }),
      diet({ activity: 'physical' }),
    )
    expect(big.trace.find((r) => r.id === 'surplus')?.params).toMatchObject({
      capped: 1,
      kcal: 400,
    })
  })

  test('strength, recomp and general run at maintenance', () => {
    for (const goal of ['strength', 'recomp', 'general'] as const) {
      const t = dietTargets(makeProfile({ goal }), diet())
      expect(t.kcal).toBe(t.maintenance)
      expect(ids(t)).toContain('goal_maintenance')
    }
  })

  test('missing height: protein only, no energy', () => {
    const t = dietTargets(makeProfile({ heightCm: null }), diet())
    expect(t.kcal).toBeNull()
    expect(t.protein?.g).toBeGreaterThan(0)
    expect(ids(t)).toContain('missing_height')
  })

  test('missing weight: nothing to compute', () => {
    const t = dietTargets(makeProfile({ weightKg: null }), diet())
    expect(t.kcal).toBeNull()
    expect(t.protein).toBeNull()
    expect(ids(t)).toContain('missing_weight')
  })

  test('every trace step is a plain {id, params}; the estimate caveat is always last', () => {
    const t = dietTargets(makeProfile({ goal: 'fat_loss' }), diet())
    expect(t.trace.at(-1)?.id).toBe('estimate')
    for (const r of t.trace) expect(typeof r.id).toBe('string')
  })
})

describe('protein rules', () => {
  test('vegan gets +0.2 g/kg', () => {
    const veg = dietTargets(makeProfile({ goal: 'muscle', weightKg: 70, heightCm: 175 }), diet())
    const vegan = dietTargets(
      makeProfile({ goal: 'muscle', weightKg: 70, heightCm: 175 }),
      diet({ pattern: 'vegan' }),
    )
    expect(vegan.protein?.gPerKg).toBe(1.8)
    expect(veg.protein?.gPerKg).toBe(1.6)
    expect(ids(vegan)).toContain('protein_vegan')
  })

  test('never above 2.2 g/kg, even vegan on a cut', () => {
    const t = dietTargets(makeProfile({ goal: 'fat_loss' }), diet({ pattern: 'vegan' }))
    expect(t.protein?.gPerKg).toBeLessThanOrEqual(2.2)
    expect(t.protein?.band[1]).toBeLessThanOrEqual(
      Math.round((2.2 * (t.protein?.refWeightKg ?? 0)) / 5) * 5,
    )
  })

  test('protein never exceeds 35 % of the energy target', () => {
    fc.assert(
      fc.property(
        fc.record({
          age: fc.integer({ min: 18, max: 90 }),
          sex: fc.constantFrom('male', 'female', 'unspecified'),
          weightKg: fc.integer({ min: 35, max: 200 }),
          heightCm: fc.integer({ min: 135, max: 210 }),
          goal: fc.constantFrom('muscle', 'strength', 'fat_loss', 'recomp', 'general'),
          daysPerWeek: fc.integer({ min: 1, max: 6 }),
        }),
        fc.constantFrom('veg', 'vegan'),
        (p, pattern) => {
          const t = dietTargets(makeProfile(p), diet({ pattern: pattern as 'veg' }))
          if (t.kcal !== null && t.protein)
            expect(t.protein.g * 4).toBeLessThanOrEqual(0.35 * t.kcal)
        },
      ),
    )
  })

  test('the 35 % energy cap trims protein and says so', () => {
    // Vegan cut, 60 kg at 160 cm, 60 y, 1 day a week: 2.0 g/kg × 60 = 120 g, but 35 % of
    // 1350 kcal is 118 g → 115 g.
    const t = dietTargets(
      makeProfile({
        sex: 'female',
        age: 60,
        weightKg: 60,
        heightCm: 160,
        goal: 'fat_loss',
        daysPerWeek: 1,
      }),
      diet({ pattern: 'vegan', activity: null }),
    )
    expect(t.kcal).toBe(1350)
    expect(t.protein?.g).toBe(115)
    expect(ids(t)).toContain('protein_cap_energy')
  })

  test('per meal is the daily target over 4, rounded to 5', () => {
    const t = dietTargets(makeProfile({ weightKg: 80, heightCm: 180, goal: 'muscle' }), diet())
    expect(t.protein?.perMeal).toBe(Math.round((t.protein?.g ?? 0) / 4 / 5) * 5)
  })

  test('the band contains the target', () => {
    for (const goal of ['muscle', 'strength', 'fat_loss', 'recomp', 'general'] as const) {
      const p = dietTargets(makeProfile({ goal }), diet()).protein
      expect(p?.band[0]).toBeLessThanOrEqual(p?.g ?? 0)
      expect(p?.band[1]).toBeGreaterThanOrEqual(p?.g ?? 0)
    }
  })
})

describe('optional macros (R2 §3)', () => {
  test('fat 25 % (≥ 20 g), carbs the rest (≥ 130 g), fibre 15 g / 1000 kcal', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'male',
        age: 25,
        weightKg: 70,
        heightCm: 172,
        daysPerWeek: 4,
        goal: 'muscle',
      }),
      diet({ numbersMode: 'full' }),
    )
    expect(t.kcal).toBe(2750)
    expect(t.macros?.fat.g).toBe(Math.round((0.25 * 2750) / 9))
    expect(t.macros?.fibre.g).toBe(41)
    const carbs = Math.round((2750 - (t.protein?.g ?? 0) * 4 - (t.macros?.fat.g ?? 0) * 9) / 4)
    expect(t.macros?.carbs.g).toBe(carbs)
    expect(t.macros?.fat.range[0]).toBeLessThan(t.macros?.fat.range[1] ?? 0)
  })

  test('carbs never below 130 g, fat never below 20 g', () => {
    const t = dietTargets(
      makeProfile({
        sex: 'female',
        age: 40,
        weightKg: 45,
        heightCm: 148,
        goal: 'fat_loss',
        daysPerWeek: 1,
      }),
      diet(),
    )
    expect(t.macros?.carbs.g).toBeGreaterThanOrEqual(130)
    expect(t.macros?.fat.g).toBeGreaterThanOrEqual(20)
  })

  test('water: 8 glasses, optional', () => {
    expect(dietTargets(makeProfile(), diet()).water).toEqual({ glasses: 8 })
  })
})

describe('custom targets (a doctor’s numbers)', () => {
  test('used as they are, marked custom, never below 800 kcal', () => {
    const t = dietTargets(makeProfile(), diet({ customTarget: { kcal: 600, protein: 70 } }))
    expect(t.custom).toBe(true)
    expect(t.kcal).toBe(800)
    expect(t.protein?.g).toBe(70)
    expect(ids(t)).toContain('custom_target')
    const proteinOnly = dietTargets(
      makeProfile({ weightKg: null }),
      diet({ customTarget: { kcal: null, protein: null } }),
    )
    expect(proteinOnly.kcal).toBeNull()
    expect(proteinOnly.protein).toBeNull()
  })

  test('an under-18 custom target is ignored', () => {
    const t = dietTargets(
      makeProfile({ age: 16 }),
      diet({ customTarget: { kcal: 1500, protein: 60 } }),
    )
    expect(t.custom).toBe(false)
    expect(t.kcal).toBeNull()
  })
})

// ---------- Trend ----------
const TODAY = '2026-12-01'
function weighIns(days: number, start: number, perWeekPct: number, everyNth = 1): WeighIn[] {
  const end = parseDayKey(TODAY)
  const out: WeighIn[] = []
  for (let i = days - 1; i >= 0; i -= everyNth) {
    const kg = start * (1 + (perWeekPct / 100) * ((days - 1 - i) / 7))
    out.push({ date: dayKey(addDays(end, -i)), kg: Math.round(kg * 100) / 100 })
  }
  return out
}

describe('weight trend (R2 §1.6)', () => {
  test('rate needs ≥ 3 weigh-ins in each of the last 3 weeks', () => {
    expect(weeklyRate(weighIns(21, 70, -0.5, 3), TODAY)).toBeNull() // every 3rd day: 2–3 a week
    expect(weeklyRate(weighIns(21, 70, -0.5, 2), TODAY)).not.toBeNull()
  })

  test('rate is (mean of last 7 − mean of days 15–21) ÷ 2 ÷ current weight', () => {
    const r = weeklyRate(weighIns(21, 80, -1), TODAY)
    expect(r).toBeCloseTo(-1, 1)
  })

  test('weigh-ins on excluded days never count', () => {
    const w = weighIns(21, 70, -1)
    const excluded = new Set(w.slice(-7).map((x) => x.date))
    expect(weeklyRate(w, TODAY, excluded)).toBeNull()
  })

  test('trendRates gives this week, last week and the week before', () => {
    const rates = trendRates(weighIns(35, 80, -1.5), TODAY)
    expect(rates.every((r) => r !== null && r < -1)).toBe(true)
  })

  const fatLoss = makeProfile({
    sex: 'male',
    age: 30,
    weightKg: 80,
    heightCm: 178,
    goal: 'fat_loss',
    daysPerWeek: 4,
  })
  const decide = (p: Profile, d: DietProfile, rates: (number | null)[], today = TODAY) =>
    trendAdjustment({ profile: p, diet: d, targets: dietTargets(p, d), rates, today })

  test('off unless the person opted in', () => {
    expect(decide(fatLoss, diet(), [-1.5, -1.5, -1.5]).action).toBe('none')
  })

  test('losing > 1 %/week twice: +150 automatically, never above TDEE', () => {
    const d = diet({ weightTrend: true })
    const r = decide(fatLoss, d, [-1.3, -1.2, null])
    expect(r).toMatchObject({ action: 'auto', kcal: 150, reason: 'fast_loss' })
    // Already at TDEE: nothing more to add on a cut.
    const p = dietTargets(fatLoss, d)
    const atTdee = diet({
      weightTrend: true,
      adjustments: [
        { day: '2026-10-01', kcal: (p.tdee ?? 0) - (p.kcal ?? 0), reason: 'fast_loss' },
      ],
    })
    expect(decide(fatLoss, atTdee, [-1.3, -1.2, null]).action).toBe('none')
  })

  test('only one check fast is not enough', () => {
    expect(decide(fatLoss, diet({ weightTrend: true }), [-1.3, -0.6, null]).action).toBe('none')
  })

  test('at most one step every 2 weeks', () => {
    const d = diet({
      weightTrend: true,
      adjustments: [{ day: '2026-11-24', kcal: 150, reason: 'fast_loss' }],
    })
    expect(decide(fatLoss, d, [-1.3, -1.3, null]).trace[0]?.id).toBe('trend_wait')
  })

  test('stalled cut: offers −100, never auto', () => {
    const lean = makeProfile({
      sex: 'male',
      age: 30,
      weightKg: 70,
      heightCm: 180,
      goal: 'fat_loss',
      daysPerWeek: 4,
    })
    const r = decide(lean, diet({ weightTrend: true }), [-0.1, 0, -0.2])
    expect(r).toMatchObject({ action: 'offer', kcal: -100, reason: 'slow_loss' })
  })

  test('stalled cut: no offer that would push the cut past 500 kcal', () => {
    // 80 kg at 178 cm: BMI 25.2, a 15 % cut of 398; another 100 would make it 498 → over 500 after rounding.
    expect(decide(fatLoss, diet({ weightTrend: true }), [0, 0, 0]).trace[0]?.params.allowed).toBe(0)
  })

  test('stalled cut at the floor: no offer', () => {
    const small = makeProfile({
      sex: 'female',
      age: 50,
      weightKg: 45,
      heightCm: 150,
      goal: 'fat_loss',
      daysPerWeek: 1,
    })
    expect(decide(small, diet({ weightTrend: true }), [0, 0, 0]).action).toBe('none')
  })

  test('cumulative adjustments stay within ±15 % of TDEE', () => {
    const d0 = diet({ weightTrend: true })
    const tdee = dietTargets(fatLoss, d0).tdee ?? 0
    const many = diet({
      weightTrend: true,
      adjustments: [{ day: '2026-09-01', kcal: -Math.round(0.15 * tdee), reason: 'slow_loss' }],
    })
    expect(decide(fatLoss, many, [0, 0, 0]).action).toBe('none')
    const applied = dietTargets(
      fatLoss,
      diet({
        weightTrend: true,
        adjustments: [{ day: '2026-09-01', kcal: -2000, reason: 'slow_loss' }],
      }),
    )
    expect(applied.trace.find((r) => r.id === 'trend_adjust')?.params.kcal).toBe(
      -Math.round(0.15 * tdee),
    )
  })

  test('muscle: gaining fast trims 100; stalled offers +100', () => {
    const p = makeProfile({
      sex: 'male',
      age: 25,
      weightKg: 70,
      heightCm: 175,
      goal: 'muscle',
      daysPerWeek: 4,
    })
    const d = diet({ weightTrend: true })
    expect(decide(p, d, [0.7, 0.6, null])).toMatchObject({
      action: 'auto',
      kcal: -100,
      reason: 'fast_gain',
    })
    expect(decide(p, d, [0.05, 0, 0.02])).toMatchObject({
      action: 'offer',
      kcal: 100,
      reason: 'slow_gain',
    })
    expect(decide(p, d, [0.3, 0.3, 0.3]).action).toBe('none')
    const adv = { ...p, experience: 'advanced' as const }
    expect(decide(adv, d, [0.3, 0.3, null]).reason).toBe('fast_gain')
  })

  test('not enough data, youth, pregnancy and doctor-guided: no adjustment', () => {
    const d = diet({ weightTrend: true })
    expect(decide(fatLoss, d, [null, null, null]).trace[0]?.id).toBe('trend_not_enough')
    expect(decide(makeProfile({ age: 16 }), d, [-2, -2, -2]).action).toBe('none')
    expect(
      decide(fatLoss, diet({ weightTrend: true, doctorGuided: true }), [-2, -2, -2]).action,
    ).toBe('none')
    expect(
      decide(fatLoss, diet({ weightTrend: true, breastfeeding: true }), [-2, -2, -2]).action,
    ).toBe('none')
  })

  test('adjustments are applied to the target and shown in the trace', () => {
    const d = diet({
      weightTrend: true,
      adjustments: [{ day: '2026-11-01', kcal: 150, reason: 'fast_loss' }],
    })
    const without = dietTargets(fatLoss, diet({ weightTrend: true }))
    const withAdj = dietTargets(fatLoss, d)
    expect((withAdj.kcal ?? 0) - (without.kcal ?? 0)).toBe(150)
    expect(ids(withAdj)).toContain('trend_adjust')
  })
})

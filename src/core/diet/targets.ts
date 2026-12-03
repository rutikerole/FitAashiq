// Energy and protein targets (R2 §1–§3, §6, §10; DIET_BRIEF "Science and safety"). Pure and
// deterministic. Every output carries an ordered trace of the rules that applied and their
// inputs, which the "Kyun?" sheet prints, like the gym engine's plan reasons (ADR-004).
import { addDays, dayKey, parseDayKey } from '../dates.ts'
import type { Experience, Goal, Profile, Sex } from '../types.ts'
import type { DayActivity, DietProfile, Reason, TrendAdjustment } from './model.ts'
import {
  ADD_FOOD_KCAL,
  addFoodForFastLoss,
  applyFloors,
  ASIAN_BMI,
  bmiOf,
  deficitAllowedAtBmi,
  dietGate,
  KCAL_NEVER_BELOW,
  NO_DEFICIT_BELOW_BMI,
  SENIOR,
  type DietGate,
} from './safety.ts'

// ---------- Constants (R2 §10, with sources) ----------
/** Mifflin 1990. Unspecified: the paper's combined equation at sex = 0.5 (−161 + 166/2). */
export const MSJ_CONST: Record<Sex, number> = { male: 5, female: -161, unspecified: -78 }
/** ICMR 2020 sedentary 1.40; FAO 2004 examples 1.53 / 1.76. */
export const PAL_BASE: Record<DayActivity, number> = { sitting: 1.4, on_feet: 1.55, physical: 1.75 }
/** FAO 2004: +0.20 PAL for 7 h a week; MET arithmetic gives ≈ 0.024. */
export const PAL_PER_WEEKLY_HOUR = 0.025
export const PAL_MAX = 2.0
export const KCAL_ROUND = 50
/** If the activity question was never asked: training days alone (R2 §1.3 table). */
export function palFromDaysOnly(days: number): number {
  return days <= 1 ? 1.4 : days <= 3 ? 1.45 : days <= 5 ? 1.5 : 1.55
}

/** ISSN 2017 + DGI cut-offs; Murphy & Koehler 2022 cap. */
export const DEFICIT_MAX_KCAL = 500
export function deficitPctForBmi(bmi: number): number {
  return bmi < ASIAN_BMI.overweight ? 0.1 : bmi < ASIAN_BMI.obese ? 0.15 : 0.2
}
/** Iraki 2019; cap is our convention. */
export const SURPLUS_PCT: Record<Experience, number> = {
  beginner: 0.1,
  intermediate: 0.1,
  advanced: 0.05,
}
export const SURPLUS_MAX_KCAL = 400

/** ISSN 2017, Morton 2018. */
export const PROTEIN_G_PER_KG: Record<Goal, number> = {
  general: 1.2,
  strength: 1.6,
  muscle: 1.6,
  recomp: 1.8,
  fat_loss: 1.8,
}
/** The band shown around the target (R2 §2.1 "shown range"). */
export const PROTEIN_BAND: Record<Goal, [number, number]> = {
  general: [1.0, 1.6],
  strength: [1.4, 2.0],
  muscle: [1.6, 2.2],
  recomp: [1.6, 2.2],
  fat_loss: [1.6, 2.2],
}
export const PROTEIN_VEGAN_BONUS = 0.2 // Reid-McCann 2025
export const PROTEIN_MAX_G_PER_KG = 2.2 // Morton 2018 upper CI
export const PROTEIN_MAX_ENERGY_SHARE = 0.35 // inside ICMR's UL (< 40 %)
export const PROTEIN_SENIOR = { min: 1.2, max: 1.5 } as const // PROT-AGE 2013
export const PROTEIN_TEEN = 1.2 // above ICMR's RDA, from food
export const REF_WEIGHT_BMI = 25
export const MEALS_PER_DAY = 4
export const PROTEIN_ROUND = 5

export const FAT_SHARE = 0.25
export const FAT_RANGE = [0.2, 0.3] as const
export const FAT_MIN_G = 20
export const FAT_MIN_G_PER_KG = 0.5
export const CARB_MIN_G = 130
export const FIBRE_G_PER_1000_KCAL = 15
export const WATER_GLASSES = 8

/** ICMR-NIN 2020 additions, shown as information only (R2 §7.2). */
export const PREGNANCY_INFO = { kcal: 350, protein: [9.5, 22] } as const
export const BREASTFEEDING_INFO = { kcal: [600, 520], protein: [16.9, 13.2] } as const

const round = (x: number, step: number) => Math.round(x / step) * step
const r1 = (x: number) => Math.round(x * 10) / 10
const r3 = (x: number) => Math.round(x * 1000) / 1000

export function bmr(p: { weightKg: number; heightCm: number; age: number; sex: Sex }): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + MSJ_CONST[p.sex]
}

export function weeklyTrainingHours(p: Pick<Profile, 'daysPerWeek' | 'sessionMinutes'>): number {
  return (p.daysPerWeek * p.sessionMinutes) / 60
}

export function pal(activity: DayActivity | null, p: Profile): number {
  if (activity === null) return palFromDaysOnly(p.daysPerWeek)
  return Math.min(PAL_MAX, PAL_BASE[activity] + PAL_PER_WEEKLY_HOUR * weeklyTrainingHours(p))
}

export interface ProteinTarget {
  g: number
  band: [number, number]
  perMeal: number
  gPerKg: number
  refWeightKg: number
  /** Under-18s see servings ("har meal mein ek protein wali cheez"), grams only on tap. */
  servings: number | null
}

export interface DietTargets {
  gate: DietGate
  bmr: number | null
  pal: number | null
  /** BMR × PAL, unrounded: what percentages are taken of. */
  tdee: number | null
  /** Maintenance, rounded to 50. */
  maintenance: number | null
  /** The energy target, or null where a calorie target isn't allowed. */
  kcal: number | null
  protein: ProteinTarget | null
  macros: {
    fat: { g: number; range: [number, number] }
    carbs: { g: number }
    fibre: { g: number }
  } | null
  water: { glasses: number } | null
  info: { kind: 'pregnancy' | 'breastfeeding' } | null
  /** A target the person (or their doctor) set: shown as theirs and never adjusted. */
  custom: boolean
  trace: Reason[]
}

type DietInput = Pick<
  DietProfile,
  | 'activity'
  | 'pattern'
  | 'doctorGuided'
  | 'breastfeeding'
  | 'numbersMode'
  | 'customTarget'
  | 'adjustments'
  | 'weightTrend'
>

export function dietTargets(profile: Profile, diet: DietInput): DietTargets {
  const gate = dietGate(profile, diet)
  const trace: Reason[] = [...gate.reasons]
  const out: DietTargets = {
    gate,
    bmr: null,
    pal: null,
    tdee: null,
    maintenance: null,
    kcal: null,
    protein: null,
    macros: null,
    water: gate.allow.water ? { glasses: WATER_GLASSES } : null,
    info: null,
    custom: false,
    trace,
  }
  if (gate.flags.pregnant || gate.flags.breastfeeding) {
    out.info = { kind: gate.flags.pregnant ? 'pregnancy' : 'breastfeeding' }
    trace.push(
      gate.flags.pregnant
        ? {
            id: 'pregnancy_info',
            params: {
              kcal: PREGNANCY_INFO.kcal,
              proteinLow: PREGNANCY_INFO.protein[0],
              proteinHigh: PREGNANCY_INFO.protein[1],
            },
            cite: 'ICMR-NIN 2020',
          }
        : {
            id: 'breastfeeding_info',
            params: {
              kcalEarly: BREASTFEEDING_INFO.kcal[0],
              kcalLate: BREASTFEEDING_INFO.kcal[1],
              proteinEarly: BREASTFEEDING_INFO.protein[0],
              proteinLate: BREASTFEEDING_INFO.protein[1],
            },
            cite: 'ICMR-NIN 2020',
          },
    )
  }

  // A doctor's numbers, typed in by an adult: shown as theirs, never adjusted (R2 §7.5).
  if (diet.customTarget && !gate.flags.youth) {
    const { kcal, protein } = diet.customTarget
    out.custom = true
    out.kcal = kcal === null ? null : Math.max(KCAL_NEVER_BELOW, kcal)
    out.protein =
      protein === null
        ? null
        : {
            g: protein,
            band: [protein, protein],
            perMeal: round(protein / MEALS_PER_DAY, PROTEIN_ROUND),
            gPerKg: profile.weightKg ? r1(protein / profile.weightKg) : 0,
            refWeightKg: profile.weightKg ?? 0,
            servings: null,
          }
    trace.push({ id: 'custom_target', params: { kcal: out.kcal ?? '-', protein: protein ?? '-' } })
    return out
  }

  if (!gate.allow.kcalTarget && !gate.allow.proteinTarget) return out
  const { weightKg, heightCm, age, sex } = profile
  if (weightKg === null) {
    trace.push({ id: 'missing_weight', params: {} })
    return out
  }

  // ---- Energy ----
  let energy: number | null = null // the target, before it is hidden where not allowed
  let goal: Goal = profile.goal
  if (gate.flags.youth && goal !== 'general') {
    trace.push({ id: 'youth_goal_general', params: { goal } })
    goal = 'general'
  }
  if (heightCm === null) trace.push({ id: 'missing_height', params: {} })
  else {
    const b = bmr({ weightKg, heightCm, age, sex })
    const activity = diet.activity
    const p = pal(activity, profile)
    const tdee = b * p
    out.bmr = Math.round(b)
    out.pal = r3(p)
    out.tdee = Math.round(tdee)
    out.maintenance = round(tdee, KCAL_ROUND)
    trace.push({
      id: 'bmr',
      params: { kcal: out.bmr, weightKg, heightCm, age, sex, constant: MSJ_CONST[sex] },
      cite: 'Mifflin 1990',
    })
    trace.push(
      activity === null
        ? {
            id: 'pal_days',
            params: { pal: out.pal, days: profile.daysPerWeek },
            cite: 'ICMR 2020; FAO 2004',
          }
        : {
            id: 'pal',
            params: {
              pal: out.pal,
              base: PAL_BASE[activity],
              activity,
              hours: r1(weeklyTrainingHours(profile)),
              perHour: PAL_PER_WEEKLY_HOUR,
              capped:
                PAL_BASE[activity] + PAL_PER_WEEKLY_HOUR * weeklyTrainingHours(profile) > PAL_MAX
                  ? 1
                  : 0,
            },
            cite: 'ICMR 2020; FAO 2004',
          },
    )
    trace.push({ id: 'maintenance', params: { kcal: out.maintenance, bmr: out.bmr, pal: out.pal } })

    const bmi = bmiOf(weightKg, heightCm)
    let target = tdee
    if (gate.flags.clearance && (goal === 'fat_loss' || goal === 'muscle')) {
      trace.push({ id: 'clearance_maintenance', params: { goal } })
    } else if (goal === 'fat_loss' && gate.allow.deficit) {
      if (!deficitAllowedAtBmi(bmi, gate.flags.senior)) {
        trace.push({
          id: bmi < NO_DEFICIT_BELOW_BMI ? 'underweight_no_deficit' : 'senior_no_deficit',
          params: { bmi: r1(bmi) },
          cite: bmi < NO_DEFICIT_BELOW_BMI ? 'Honary 2019' : 'ESPEN 2022',
        })
      } else {
        const pct = gate.flags.senior ? SENIOR.deficitPct : deficitPctForBmi(bmi)
        const cap = gate.flags.senior ? SENIOR.deficitMaxKcal : DEFICIT_MAX_KCAL
        const cut = Math.min(cap, pct * tdee)
        target = tdee - cut
        trace.push({
          id: 'deficit',
          params: {
            pct: pct * 100,
            bmi: r1(bmi),
            kcal: Math.round(cut),
            cap,
            capped: pct * tdee > cap ? 1 : 0,
          },
          cite: gate.flags.senior ? 'ESPEN 2022' : 'ISSN 2017; Murphy & Koehler 2022; DGI 2024',
        })
      }
    } else if (goal === 'muscle' && gate.allow.surplus) {
      const pct = gate.flags.senior ? SENIOR.surplusPct : SURPLUS_PCT[profile.experience]
      const add = Math.min(SURPLUS_MAX_KCAL, pct * tdee)
      target = tdee + add
      trace.push({
        id: 'surplus',
        params: {
          pct: pct * 100,
          experience: profile.experience,
          kcal: Math.round(add),
          cap: SURPLUS_MAX_KCAL,
          capped: pct * tdee > SURPLUS_MAX_KCAL ? 1 : 0,
        },
        cite: 'Iraki 2019',
      })
    } else {
      trace.push({ id: 'goal_maintenance', params: { goal } })
    }

    // Trend fine-tuning, only for an adult who opted in (R2 §1.6), within ±15 % of TDEE.
    if (diet.weightTrend && gate.allow.trend && diet.adjustments.length > 0) {
      const sum = diet.adjustments.reduce((s, a) => s + a.kcal, 0)
      const bound = TREND.maxCumulativePct * tdee
      const applied = Math.max(-bound, Math.min(bound, sum))
      target += applied
      trace.push({
        id: 'trend_adjust',
        params: { kcal: Math.round(applied), steps: diet.adjustments.length },
      })
    }

    const floored = applyFloors(round(target, KCAL_ROUND), sex, b)
    if (floored.bound !== null)
      trace.push({
        id: 'floor',
        params: { kcal: floored.kcal, bound: floored.bound, sex },
        cite: 'AHA/ACC/TOS 2013',
      })
    if (goal === 'fat_loss' && gate.allow.deficit && floored.kcal >= tdee - 100 && target < tdee)
      trace.push({ id: 'floor_binds_deficit', params: { kcal: floored.kcal } })
    energy = floored.kcal
    if (gate.allow.kcalTarget) {
      out.kcal = energy
      trace.push({ id: 'target', params: { kcal: energy } })
    }
  }

  // ---- Protein ----
  if (gate.allow.proteinTarget)
    out.protein = proteinTarget(profile, diet.pattern, goal, gate, energy, trace)

  // ---- The optional macros: hidden unless the person chose "full" (R2 §3) ----
  if (out.kcal !== null && out.protein !== null) {
    const kcal = out.kcal
    const fat = Math.max(
      Math.round((FAT_SHARE * kcal) / 9),
      FAT_MIN_G,
      Math.round(FAT_MIN_G_PER_KG * out.protein.refWeightKg),
    )
    const carbs = Math.max(CARB_MIN_G, Math.round((kcal - out.protein.g * 4 - fat * 9) / 4))
    out.macros = {
      fat: {
        g: fat,
        range: [
          Math.max(FAT_MIN_G, Math.round((FAT_RANGE[0] * kcal) / 9)),
          Math.max(FAT_MIN_G, Math.round((FAT_RANGE[1] * kcal) / 9)),
        ],
      },
      carbs: { g: carbs },
      fibre: { g: Math.round((FIBRE_G_PER_1000_KCAL * kcal) / 1000) },
    }
    trace.push({
      id: 'macros',
      params: { fat, carbs, fibre: out.macros.fibre.g },
      cite: 'ICMR-NIN 2020',
    })
  }
  if (out.water) trace.push({ id: 'water', params: { glasses: WATER_GLASSES }, cite: 'DGI 2024' })
  trace.push({ id: 'estimate', params: { error: 10 }, cite: 'Frankenfield 2005' })
  return out
}

function proteinTarget(
  profile: Profile,
  pattern: DietProfile['pattern'],
  goal: Goal,
  gate: DietGate,
  energy: number | null,
  trace: Reason[],
): ProteinTarget {
  const weight = profile.weightKg ?? 0
  // Teens: actual weight (adult BMI cut-offs don't apply to growing bodies; no BMI is used).
  const ref =
    gate.flags.youth || profile.heightCm === null
      ? weight
      : Math.min(weight, REF_WEIGHT_BMI * (profile.heightCm / 100) ** 2)
  let gpk = gate.flags.youth ? PROTEIN_TEEN : PROTEIN_G_PER_KG[goal]
  let band: [number, number] = gate.flags.youth ? [1.0, 1.4] : [...PROTEIN_BAND[goal]]
  const steps: Reason[] = [
    {
      id: gate.flags.youth ? 'protein_teen' : 'protein_goal',
      params: { gPerKg: gpk, goal },
      cite: gate.flags.youth ? 'Desbrow 2014; ICMR 2020' : 'ISSN 2017; Morton 2018',
    },
  ]
  if (ref < weight)
    steps.push({
      id: 'protein_ref_weight',
      params: { refKg: r1(ref), weightKg: weight, bmi: REF_WEIGHT_BMI },
    })
  if (pattern === 'vegan') {
    gpk += PROTEIN_VEGAN_BONUS
    band = [band[0] + PROTEIN_VEGAN_BONUS, band[1] + PROTEIN_VEGAN_BONUS]
    steps.push({
      id: 'protein_vegan',
      params: { add: PROTEIN_VEGAN_BONUS },
      cite: 'Reid-McCann 2025',
    })
  }
  if (gate.flags.senior) {
    gpk = Math.min(PROTEIN_SENIOR.max, Math.max(PROTEIN_SENIOR.min, gpk))
    band = [PROTEIN_SENIOR.min, PROTEIN_SENIOR.max]
    steps.push({
      id: 'protein_senior',
      params: { min: PROTEIN_SENIOR.min, max: PROTEIN_SENIOR.max },
      cite: 'PROT-AGE 2013',
    })
  }
  if (gpk > PROTEIN_MAX_G_PER_KG) {
    gpk = PROTEIN_MAX_G_PER_KG
    steps.push({ id: 'protein_cap_kg', params: { max: PROTEIN_MAX_G_PER_KG }, cite: 'Morton 2018' })
  }
  band = [Math.min(band[0], gpk), Math.min(band[1], PROTEIN_MAX_G_PER_KG)]
  let g = round(gpk * ref, PROTEIN_ROUND)
  let hi = round(band[1] * ref, PROTEIN_ROUND)
  if (energy !== null) {
    const max = Math.floor((PROTEIN_MAX_ENERGY_SHARE * energy) / 4 / PROTEIN_ROUND) * PROTEIN_ROUND
    if (g > max) {
      g = max
      steps.push({ id: 'protein_cap_energy', params: { g: max, share: 35, kcal: energy } })
    }
    hi = Math.min(hi, max)
  }
  const lo = Math.min(round(band[0] * ref, PROTEIN_ROUND), g)
  const perMeal = round(g / MEALS_PER_DAY, PROTEIN_ROUND)
  trace.push(...steps, {
    id: 'protein',
    params: { g, gPerKg: r1(gpk), refKg: r1(ref), perMeal, low: lo, high: Math.max(hi, g) },
  })
  return {
    g,
    band: [lo, Math.max(hi, g)],
    perMeal,
    gPerKg: r1(gpk),
    refWeightKg: r1(ref),
    servings: gate.flags.youth ? MEALS_PER_DAY : null,
  }
}

// ---------- Fine-tuning from the weight trend (R2 §1.6) ----------
export const TREND = {
  weighInsPerWeek: 3,
  weeks: 3,
  stepKcal: 150,
  minDaysBetween: 14,
  maxCumulativePct: 0.15,
  slowLossPct: -0.25,
  fastGainPct: { default: 0.5, advanced: 0.25 },
  slowGainPct: 0.1,
  trimKcal: 100,
  offerKcal: 100,
  surplusMaxPct: 0.2,
} as const

export interface WeighIn {
  date: string
  kg: number
}

/**
 * The rate of change ending on `endDay`, in % of body weight a week: (mean of the last 7 days −
 * mean of days 15–21) ÷ 2 ÷ current weight. Null unless each of the 3 weeks has ≥ 3 weigh-ins.
 * Weigh-ins on excluded days (fasts, sick days) never count.
 */
export function weeklyRate(
  weighIns: readonly WeighIn[],
  endDay: string,
  excluded: ReadonlySet<string> = new Set(),
): number | null {
  const end = parseDayKey(endDay)
  const week = (i: number) => {
    const from = dayKey(addDays(end, -7 * i - 6))
    const to = dayKey(addDays(end, -7 * i))
    return weighIns.filter((w) => w.date >= from && w.date <= to && !excluded.has(w.date))
  }
  const weeks = [week(0), week(1), week(2)]
  if (weeks.some((w) => w.length < TREND.weighInsPerWeek)) return null
  const mean = (ws: WeighIn[]) => ws.reduce((s, w) => s + w.kg, 0) / ws.length
  const latest = [...(weeks[0] ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  if (!latest) return null
  return ((mean(weeks[0] ?? []) - mean(weeks[2] ?? [])) / 2 / latest.kg) * 100
}

/** This week's rate, last week's and the week before's (each needs its own 3 weeks of data). */
export function trendRates(
  weighIns: readonly WeighIn[],
  today: string,
  excluded: ReadonlySet<string> = new Set(),
): [number | null, number | null, number | null] {
  const t = parseDayKey(today)
  const at = (k: number) => weeklyRate(weighIns, dayKey(addDays(t, -7 * k)), excluded)
  return [at(0), at(1), at(2)]
}

export interface TrendDecision {
  /** 'auto' is applied by the app with its line; 'offer' waits for a yes; never silent. */
  action: 'none' | 'auto' | 'offer'
  kcal: number
  reason: TrendAdjustment['reason'] | null
  trace: Reason[]
}

const NONE = (trace: Reason[]): TrendDecision => ({ action: 'none', kcal: 0, reason: null, trace })

/**
 * The next trend step, if any: ≤ 150 kcal, at most every 2 weeks, ±15 % of TDEE in total, inside
 * every floor and cap. Fast loss always adds food first (rule 8).
 */
export function trendAdjustment(input: {
  profile: Profile
  diet: DietInput
  targets: DietTargets
  rates: readonly (number | null)[]
  today: string
}): TrendDecision {
  const { profile, diet, targets, rates, today } = input
  const trace: Reason[] = []
  const { gate, tdee, kcal } = targets
  if (!diet.weightTrend || !gate.allow.trend || targets.custom || tdee === null || kcal === null)
    return NONE([{ id: 'trend_off', params: {} }])
  const last = diet.adjustments.reduce<string | null>(
    (m, a) => (m === null || a.day > m ? a.day : m),
    null,
  )
  if (
    last !== null &&
    Math.round((parseDayKey(today) - parseDayKey(last)) / 86_400_000) < TREND.minDaysBetween
  )
    return NONE([{ id: 'trend_wait', params: { since: last } }])
  if (rates[0] == null)
    return NONE([
      { id: 'trend_not_enough', params: { weeks: TREND.weeks, perWeek: TREND.weighInsPerWeek } },
    ])

  const sum = diet.adjustments.reduce((s, a) => s + a.kcal, 0)
  const bound = TREND.maxCumulativePct * tdee
  const room = (delta: number) =>
    delta > 0 ? Math.min(delta, bound - sum) : Math.max(delta, -bound - sum)
  const r = rates.map((x) => (x == null ? null : r1(x)))
  const all = (n: number, ok: (x: number) => boolean) =>
    rates.slice(0, n).length === n && rates.slice(0, n).every((x) => x != null && ok(x))
  const goal = profile.goal
  const senior = gate.flags.senior
  const sex = profile.sex
  const bmr = targets.bmr

  // Losing more than 1 % a week (0.5 % for 65+) on two checks: add food, for every goal.
  if (addFoodForFastLoss(rates, senior)) {
    let add = room(ADD_FOOD_KCAL)
    if (goal === 'fat_loss') add = Math.min(add, Math.max(0, Math.round(tdee - kcal))) // never above TDEE
    trace.push({ id: 'trend_fast_loss', params: { rate: r[0] ?? 0, before: r[1] ?? 0, kcal: add } })
    return add > 0 ? { action: 'auto', kcal: add, reason: 'fast_loss', trace } : NONE(trace)
  }
  if (goal === 'fat_loss' && all(3, (x) => x > TREND.slowLossPct)) {
    const cut = -room(-TREND.offerKcal)
    const next = kcal - cut
    const maxDeficit = senior
      ? Math.min(SENIOR.deficitMaxKcal, SENIOR.deficitPct * tdee)
      : Math.min(DEFICIT_MAX_KCAL, 0.2 * tdee)
    const ok =
      cut > 0 &&
      profile.heightCm !== null &&
      deficitAllowedAtBmi(bmiOf(profile.weightKg ?? 0, profile.heightCm), senior) &&
      applyFloors(next, sex, bmr).bound === null &&
      tdee - next <= maxDeficit
    trace.push({
      id: 'trend_slow_loss',
      params: { rate: r[0] ?? 0, kcal: -cut, allowed: ok ? 1 : 0 },
    })
    return ok ? { action: 'offer', kcal: -cut, reason: 'slow_loss', trace } : NONE(trace)
  }
  if (goal === 'muscle') {
    const fast =
      profile.experience === 'advanced' ? TREND.fastGainPct.advanced : TREND.fastGainPct.default
    if (all(2, (x) => x > fast)) {
      const trim = -room(-TREND.trimKcal)
      const ok = trim > 0 && applyFloors(kcal - trim, sex, bmr).bound === null
      trace.push({ id: 'trend_fast_gain', params: { rate: r[0] ?? 0, limit: fast, kcal: -trim } })
      return ok ? { action: 'auto', kcal: -trim, reason: 'fast_gain', trace } : NONE(trace)
    }
    if (all(3, (x) => x < TREND.slowGainPct)) {
      const add = Math.min(
        room(TREND.offerKcal),
        Math.round(TREND.surplusMaxPct * tdee - (kcal - tdee)),
      )
      trace.push({ id: 'trend_slow_gain', params: { rate: r[0] ?? 0, kcal: add } })
      return add > 0 ? { action: 'offer', kcal: add, reason: 'slow_gain', trace } : NONE(trace)
    }
  }
  return NONE([{ id: 'trend_on_track', params: { rate: r[0] ?? 0 } }])
}

// The diet module's non-negotiable safety rules (DIET_BRIEF "Science and safety", R2 §7, §10).
// Each rule is a pure gate with its own test that fails if the rule is removed. The first
// matching gate names the mode; every applicable restriction still applies (R2 §10 order).
import type { Profile, Sex } from '../types.ts'
import type { DayTypeKind, DietProfile, FastTradition, NumbersMode, Reason } from './model.ts'

// ---------- Rule 1: floors (R2 §1.5; Jensen 2013, DGI 2024) ----------
/** Unspecified uses the higher value: a floor must protect the smaller body (R2 §1.2). */
export const KCAL_FLOOR: Record<Sex, number> = { female: 1200, male: 1500, unspecified: 1500 }
/** A very-low-calorie diet only in a medical setting (Jensen 2013): never prescribed, any mode. */
export const KCAL_NEVER_BELOW = 800

/** Raises a target to the floors: the sex floor, BMR (rounded up to 50) and 800 kcal. */
export function applyFloors(
  kcal: number,
  sex: Sex,
  bmr: number | null,
): { kcal: number; bound: 'sex' | 'bmr' | 'absolute' | null } {
  const bmrFloor = bmr === null ? 0 : Math.ceil(bmr / 50) * 50
  const floors: ['sex' | 'bmr' | 'absolute', number][] = [
    ['absolute', KCAL_NEVER_BELOW],
    ['sex', KCAL_FLOOR[sex]],
    ['bmr', bmrFloor],
  ]
  let out = kcal
  let bound: 'sex' | 'bmr' | 'absolute' | null = null
  for (const [name, floor] of floors)
    if (out < floor) {
      out = floor
      bound = name
    }
  return { kcal: out, bound }
}

// ---------- Rule 2: underweight; Rule 5: 65+ (R2 §7.1a, §7.3) ----------
export const NO_DEFICIT_BELOW_BMI = 18.5
/** DGI 2024 / WHO Asian cut-offs: overweight 23, obesity 27.5. */
export const ASIAN_BMI = { overweight: 23, obese: 27.5 } as const
export const SENIOR_AGE = 65
export const SENIOR = { deficitPct: 0.1, deficitMaxKcal: 300, surplusPct: 0.05 } as const

export function bmiOf(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

/** No deficit below BMI 18.5, ever; for 65+, only at BMI ≥ 27.5 (ESPEN 2022). */
export function deficitAllowedAtBmi(bmi: number, senior: boolean): boolean {
  if (bmi < NO_DEFICIT_BELOW_BMI) return false
  return !senior || bmi >= ASIAN_BMI.obese
}

// ---------- Rules 3–7: the gate (R2 §10 decision order) ----------
export type SafetyMode =
  | 'unwell' // locked or acutely unwell: logging only
  | 'doctor_guided' // any yes on the diet screen: logging only
  | 'pregnancy' // pregnant or breastfeeding: no deficit, no calorie target
  | 'youth' // 13–17: no calorie numbers, protein as servings
  | 'maintenance' // clearance advised and not given: no deficit or surplus
  | 'senior' // 65+: gentler cut, protein 1.2–1.5
  | 'full'

export interface DietGate {
  mode: SafetyMode
  flags: {
    youth: boolean
    senior: boolean
    pregnant: boolean
    breastfeeding: boolean
    doctorGuided: boolean
    unwell: boolean
    clearance: boolean
  }
  allow: {
    kcalTarget: boolean
    deficit: boolean
    surplus: boolean
    proteinTarget: boolean
    water: boolean
    fastingTips: boolean
    supplements: boolean
    trend: boolean
    suggestions: boolean
    /** The app never asks for or shows a goal weight, nor projects one (rule 8). */
    goalWeight: false
    projections: false
  }
  /** What the screen may show. Numbers mode decides display; it never changes what is computed. */
  show: { kcal: boolean; protein: 'grams' | 'servings' | 'none'; macros: boolean }
  reasons: Reason[]
}

type DietFlags = Pick<DietProfile, 'doctorGuided' | 'breastfeeding' | 'numbersMode'>

export function dietGate(profile: Profile, diet: DietFlags): DietGate {
  const h = profile.health
  const flags = {
    youth: profile.age < 18,
    senior: profile.age >= SENIOR_AGE,
    pregnant: h.pregnant,
    breastfeeding: diet.breastfeeding,
    doctorGuided: diet.doctorGuided,
    unwell: h.locked || h.unwell,
    clearance: h.clearanceAdvised && h.clearedAt === null,
  }
  const reasons: Reason[] = []
  const allow: DietGate['allow'] = {
    kcalTarget: true,
    deficit: true,
    surplus: true,
    proteinTarget: true,
    water: true,
    fastingTips: true,
    supplements: true,
    trend: true,
    suggestions: true,
    goalWeight: false,
    projections: false,
  }
  const noTargets = () => {
    allow.kcalTarget = false
    allow.deficit = false
    allow.surplus = false
    allow.proteinTarget = false
    allow.trend = false
    allow.suggestions = false
    allow.fastingTips = false
    allow.supplements = false
  }
  if (flags.unwell) {
    noTargets()
    reasons.push({ id: 'gate_unwell', params: {} })
  }
  // Rule 6: doctor-guided. No targets, no water target, no fasting tips (R2 §7.5).
  if (flags.doctorGuided) {
    noTargets()
    allow.water = false
    reasons.push({ id: 'gate_doctor_guided', params: {} })
  }
  // Rule 4: pregnancy and breastfeeding. No deficit, no calorie target; ICMR extras as info.
  if (flags.pregnant || flags.breastfeeding) {
    noTargets()
    reasons.push({
      id: 'gate_pregnancy',
      params: { which: flags.pregnant ? 'pregnant' : 'breastfeeding' },
      cite: 'ICMR-NIN 2020',
    })
  }
  // Rule 3: under 18. No calorie number, no deficit, no weight goal, no supplements; protein as
  // servings, from food (AAP 2016; R2 §7.1).
  if (flags.youth) {
    allow.kcalTarget = false
    allow.deficit = false
    allow.surplus = false
    allow.trend = false
    allow.fastingTips = false
    allow.supplements = false
    reasons.push({ id: 'gate_youth', params: { age: profile.age }, cite: 'AAP 2016' })
  }
  if (flags.clearance) {
    allow.deficit = false
    allow.surplus = false
    allow.fastingTips = false
    reasons.push({ id: 'gate_clearance', params: {} })
  }
  if (flags.senior) reasons.push({ id: 'gate_senior', params: { age: profile.age } })

  const mode: SafetyMode = flags.unwell
    ? 'unwell'
    : flags.doctorGuided
      ? 'doctor_guided'
      : flags.pregnant || flags.breastfeeding
        ? 'pregnancy'
        : flags.youth
          ? 'youth'
          : flags.clearance
            ? 'maintenance'
            : flags.senior
              ? 'senior'
              : 'full'

  return { mode, flags, allow, show: showFor(diet.numbersMode, flags), reasons }
}

/** Rule 7: calories are opt-in. Under-18s and pregnancy never see calorie numbers. */
function showFor(numbers: NumbersMode, f: DietGate['flags']): DietGate['show'] {
  const kcal = numbers === 'full' && !f.youth && !f.pregnant && !f.breastfeeding
  return {
    kcal,
    protein: numbers === 'no_numbers' ? 'none' : f.youth ? 'servings' : 'grams',
    macros: kcal,
  }
}

// ---------- Rule 8: no judging; Rule 12: no regulated claims (R2 §7.4, §9) ----------
/**
 * Words that judge food, eating or bodies. Any diet copy is checked with `copyIssues`, as the gym
 * copy bank is (ADR-020).
 */
export const JUDGING_WORDS = [
  'over',
  'exceeded',
  'too much',
  'cheat',
  'guilt',
  'junk',
  'bad food',
  'sin',
  'earn your food',
  'burn it off',
  'clean eating',
  'under budget',
  'streak',
  'goal weight',
] as const
/** Regulated titles and claims (NCAHP Act 2021, DMR Act 1954, CDSCO, ASCI). */
export const REGULATED_WORDS = [
  'dietitian',
  'dietician',
  'nutritionist',
  'cure',
  'treat',
  'reverse diabetes',
  'obesity',
  'diabetes',
  'blood pressure',
  'heart disease',
  'height badhao',
  'before/after',
  'kg in',
] as const

/**
 * Problems with one diet line. Safety copy may name a condition to send someone to a doctor
 * (R2 §11 a, g), so it passes `allowConditions` and is still checked for every other word.
 */
export function copyIssues(text: string, allowConditions = false): string[] {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9/ ]+/g, ' ')} `
  const has = (w: string) => t.includes(` ${w} `) || (w.includes(' ') && t.includes(w))
  const conditions = new Set(['obesity', 'diabetes', 'blood pressure', 'heart disease'])
  const issues: string[] = []
  for (const w of JUDGING_WORDS) if (has(w)) issues.push(`judging: ${w}`)
  for (const w of REGULATED_WORDS) {
    if (allowConditions && (conditions.has(w) || w === 'dietitian')) continue
    if (has(w)) issues.push(`regulated: ${w}`)
  }
  if (/\b\d+\s*kg\s+in\s+\d+/.test(t)) issues.push('regulated: kg in days')
  return issues
}

// ---------- The ">1% a week" add-food rule (R2 §1.6, §7.4 rule 5; Helms 2014) ----------
export const LOSS_FAST_PCT = 1.0
export const LOSS_FAST_PCT_SENIOR = 0.5
export const ADD_FOOD_KCAL = 150

/**
 * rates[0] is this week's rate of change (% of body weight a week), rates[1] last week's.
 * Losing faster than the limit on two consecutive checks means: add food, framed as muscle
 * protection, never as praise.
 */
export function addFoodForFastLoss(rates: readonly (number | null)[], senior: boolean): boolean {
  const limit = senior ? LOSS_FAST_PCT_SENIOR : LOSS_FAST_PCT
  const [now, before] = rates
  return now != null && before != null && now < -limit && before < -limit
}

// ---------- Rule 9: the low-intake check-in (R2 §7.4 rule 6) ----------
export const CHECKIN_EVERY_DAYS = 14
export const CHECKIN_HELP = {
  teleManas: '14416',
  teleManasTollFree: '1-800-891-4416',
  emergency: '112',
  /** "Haan, kam ho raha hai" offers a one-tap switch to no numbers. */
  offerNoNumbers: true,
  /** No SCOFF or any other screening questionnaire (NICE; Coop 2024). */
  questionnaire: false,
} as const

export interface IntakeDay {
  day: string
  /** Logged energy that day; null when unknown (nothing logged, or a vague or protein-only log). */
  kcal: number | null
  /** A fasting, sick, travel, shaadi or untracked day: never counted. */
  excluded: boolean
}

export type CheckInTrigger = 'intake' | 'fast_loss' | 'unintended_loss'

/**
 * Whether to ask, as a question and not a warning: "bas log karna reh gaya, ya sach mein kam?"
 * At most once every 14 days. Under-18s are checked against the adult floor internally (never
 * shown); weight triggers never apply to them or in pregnancy.
 */
export function lowIntakeCheckIn(input: {
  days: readonly IntakeDay[]
  sex: Sex
  goal: Profile['goal']
  gate: DietGate
  rates: readonly (number | null)[]
  lastAskedAt: number | null
  now: number
}): { ask: boolean; trigger: CheckInTrigger | null } {
  const { gate } = input
  if (input.lastAskedAt !== null && input.now - input.lastAskedAt < CHECKIN_EVERY_DAYS * 86_400_000)
    return { ask: false, trigger: null }
  const floor = KCAL_FLOOR[input.sex]
  const low = input.days
    .slice(-7)
    .filter((d) => !d.excluded && d.kcal !== null && d.kcal < floor).length
  if (low >= 5) return { ask: true, trigger: 'intake' }
  const weightCounts = !gate.flags.youth && !gate.flags.pregnant && !gate.flags.breastfeeding
  if (weightCounts) {
    if (input.goal === 'fat_loss' && addFoodForFastLoss(input.rates, false))
      return { ask: true, trigger: 'fast_loss' }
    const r = input.rates[0]
    if (input.goal !== 'fat_loss' && r != null && r < -LOSS_FAST_PCT_SENIOR)
      return { ask: true, trigger: 'unintended_loss' }
  }
  return { ask: false, trigger: null }
}

// ---------- Rule 10: fasting is the person's choice (R2 §7.7) ----------
export type FastingCaution = 'ask_doctor' | 'waterless' | 'glucose_info'
const FAST_KINDS = new Set<DayTypeKind>(['vrat', 'roza', 'nirjala'])

/** The cards a fasting day shows. Never tells anyone not to fast. */
export function fastingCautions(
  gate: DietGate,
  kind: DayTypeKind,
  tradition?: FastTradition,
): FastingCaution[] {
  if (!FAST_KINDS.has(kind)) return []
  const out: FastingCaution[] = []
  const f = gate.flags
  if (f.pregnant || f.breastfeeding || f.youth || f.doctorGuided || f.clearance)
    out.push('ask_doctor')
  const waterless =
    kind === 'nirjala' ||
    kind === 'roza' ||
    tradition === 'karva_chauth' ||
    tradition === 'jain_upvas'
  if (waterless) out.push('waterless')
  // The IDF/ADA break-the-fast thresholds, as information only: never medication advice.
  if (f.doctorGuided) out.push('glucose_info')
  return out
}
export const BREAK_FAST_GLUCOSE_MG_DL = { below: 70, above: 300 } as const

// ---------- Rule 11: supplements, adults only (R2 §7.6; FSSAI Schedule VI) ----------
export const CREATINE_MAX_G_PER_DAY = 3

/** Whey "a convenience", creatine "up to 3 g a day"; never brands, never disease claims. */
export function supplementInfo(gate: DietGate): { whey: 'convenience'; creatineMaxG: 3 } | null {
  return gate.allow.supplements
    ? { whey: 'convenience', creatineMaxG: CREATINE_MAX_G_PER_DAY }
    : null
}

const SUPPLEMENT =
  /\b(whey|protein powder|protein shake|protein bar|creatine|mass gainer|casein)\b/i
/** A supplement is never suggested; it appears only where the person logged it themselves. */
export function isSupplement(food: { id: string; name: string }): boolean {
  return SUPPLEMENT.test(food.name) || SUPPLEMENT.test(food.id.replace(/-/g, ' '))
}

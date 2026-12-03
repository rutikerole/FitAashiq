// Strict schema for backup files (ADR-015/016). Unknown keys are rejected, every number has a
// range, every string a length cap, every enum an exact list. Loaded lazily (import flow only).
import * as v from 'valibot'
import { dayKey, parseDayKey, weekKey } from '../core/dates.ts'
import { REGION_IDS } from '../core/data/regions.ts'
import { hasExercise } from '../core/engine/candidates.ts'

const id = v.pipe(v.string(), v.maxLength(64), v.regex(/^[A-Za-z0-9_-]+$/))
/** Must name an exercise this version of the app knows, or screens would have nothing to show. */
const exerciseId = v.pipe(id, v.check(hasExercise, 'Unknown exercise'))
/** The range every stored timestamp must be in (also used when restoring `lastBackupAt`). */
export const TS_MIN = Date.UTC(2015, 0, 1)
export const TS_MAX = Date.UTC(2100, 0, 1)
const ts = v.pipe(v.number(), v.integer(), v.minValue(TS_MIN), v.maxValue(TS_MAX))
const num = (min: number, max: number) =>
  v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max))
const int = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max))
const text = (max: number) => v.pipe(v.string(), v.maxLength(max))

const JOINTS = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle', 'neck'] as const
const EQUIPMENT = [
  'barbell',
  'rack',
  'bench',
  'dumbbell',
  'kettlebell',
  'cable',
  'machine',
  'pullup_bar',
  'dip_bars',
  'band',
] as const
const DAY_KINDS = [
  'full_a',
  'full_b',
  'full_c',
  'upper_a',
  'upper_b',
  'lower_a',
  'lower_b',
  'push',
  'pull',
  'legs',
] as const
const ROLES = ['main', 'secondary', 'accessory'] as const
const GOALS = ['muscle', 'strength', 'fat_loss', 'recomp', 'general'] as const
const EXPERIENCE = ['beginner', 'intermediate', 'advanced'] as const
const EFFORTS = ['easy', 'right', 'hard', 'fail'] as const
const TYPES = ['heavy', 'compound', 'isolation', 'bodyweight', 'timed'] as const
const RULES = [
  'calibrate',
  'add_load',
  'add_rep',
  'rep_ceiling',
  'hold',
  'reduce_load',
  'harder_variation',
  'add_time',
  'deload',
] as const
const regionId = v.picklist(REGION_IDS)
const params = v.pipe(
  v.record(text(32), v.union([text(200), num(-1e6, 1e6)])),
  v.check((r) => Object.keys(r).length <= 20),
)
const kg = v.nullable(num(0, 1000))

const health = v.strictObject({
  clearanceAdvised: v.boolean(),
  locked: v.boolean(),
  pregnant: v.boolean(),
  unwell: v.boolean(),
  clearedAt: v.nullable(ts),
  screenedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
})

export const profileSchema = v.strictObject({
  id: v.literal('me'),
  nickname: text(30),
  age: int(13, 100),
  sex: v.picklist(['male', 'female', 'unspecified']),
  heightCm: v.nullable(num(100, 250)),
  weightKg: v.nullable(num(25, 300)),
  experience: v.picklist(EXPERIENCE),
  goal: v.picklist(GOALS),
  daysPerWeek: int(1, 6),
  sessionMinutes: v.picklist([30, 45, 60, 75, 90]),
  equipment: v.picklist(['gym', 'home', 'bodyweight']),
  extras: v.pipe(v.array(v.picklist(EQUIPMENT)), v.maxLength(10)),
  injuries: v.pipe(v.array(v.picklist(JOINTS)), v.maxLength(8)),
  health,
  createdAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
  levelSince: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
})

const settingsSchema = v.strictObject({
  id: v.literal('me'),
  units: v.picklist(['metric', 'imperial']),
  savage: v.boolean(),
  haptics: v.boolean(),
  sound: v.boolean(),
  motion: v.picklist(['system', 'reduced', 'full']),
  streakGoal: v.nullable(int(1, 7)),
  activePlanId: v.nullable(id),
  lastBackupAt: v.nullable(ts),
  persistAsked: v.boolean(),
  // Optional: backups made before the voice coach existed have no such field (ADR-003).
  voice: v.optional(v.boolean()),
})

const REASONS = [
  'split',
  'frequency',
  'volume',
  'reps_effort',
  'progression',
  'deload',
  'session_fit',
  'equipment',
  'injuries',
  'youth',
  'older',
  'conservative',
  'pregnancy',
  'beginner_days_cap',
  'age_days_cap',
  'supersets',
  'not_used',
] as const
const WARNINGS = [
  'no_option_equipment',
  'no_option_injury',
  'time_tight',
  'band_unlocks',
  'pullup_bar_unlocks',
] as const
const reasonNote = v.strictObject({ id: v.picklist(REASONS), params })
const warningNote = v.strictObject({ id: v.picklist(WARNINGS), params })
/** Superset labels: 'A'…'J' (a session has at most 20 items). */
const pairLabel = v.picklist(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'])
const slot = v.strictObject({
  id: text(80),
  region: regionId,
  role: v.picklist(ROLES),
  sets: int(1, 10),
  exerciseId,
  swapped: v.optional(v.boolean()),
  graduated: v.optional(v.boolean()),
  pair: v.optional(pairLabel),
})

const planSchema = v.strictObject({
  id,
  engineVersion: int(1, 1000),
  createdAt: ts,
  split: v.picklist(['full_body', 'upper_lower', 'ul_ppl', 'ppl', 'fb_ul']),
  goal: v.picklist(GOALS),
  experience: v.picklist(EXPERIENCE),
  days: v.pipe(
    v.array(
      v.strictObject({
        id: text(16),
        kind: v.picklist(DAY_KINDS),
        slots: v.pipe(v.array(slot), v.maxLength(20)),
      }),
    ),
    v.minLength(1),
    v.maxLength(7),
  ),
  daysPerWeek: int(1, 7),
  sessionMinutes: v.picklist([30, 45, 60, 75, 90]),
  loadingWeeks: int(1, 12),
  targets: v.record(regionId, num(0, 100)),
  modes: v.strictObject({
    youth: v.boolean(),
    older: v.boolean(),
    senior: v.boolean(),
    conservative: v.boolean(),
    pregnancy: v.boolean(),
  }),
  reasons: v.pipe(v.array(reasonNote), v.maxLength(40)),
  warnings: v.pipe(v.array(warningNote), v.maxLength(40)),
  manualDeloadAt: v.optional(int(0, 100000)),
  manualDeloadBlock: v.optional(int(0, 10000)),
  carriedSessions: v.optional(int(0, 100000)),
  volumeStep: v.optional(int(0, 20)),
  volumeRaised: v.optional(v.strictObject({ by: id, sets: int(1, 200) })),
})

const prescription = v.strictObject({
  type: v.picklist(TYPES),
  sets: int(1, 10),
  range: v.pipe(
    v.tuple([int(0, 600), int(0, 600)]),
    v.check(([lo, hi]) => lo <= hi, 'Range must be low to high'),
  ),
  rir: int(0, 10),
  restSec: int(0, 900),
})

const target = v.strictObject({
  kg,
  value: num(0, 3600),
  rule: v.picklist(RULES),
  switchTo: v.optional(exerciseId),
  params,
})

const sessionSchema = v.strictObject({
  id,
  planId: id,
  dayId: text(16),
  dayIndex: int(0, 6),
  kind: v.picklist(DAY_KINDS),
  status: v.literal('done'), // backups only ever contain finished workouts
  startedAt: ts,
  endedAt: v.nullable(ts),
  block: int(0, 10000),
  week: int(0, 20),
  deload: v.boolean(),
  atHome: v.nullable(v.picklist(['gym', 'home', 'bodyweight'])),
  atHomeExtras: v.optional(v.pipe(v.array(v.picklist(EQUIPMENT)), v.maxLength(10))),
  items: v.pipe(
    v.array(
      v.strictObject({
        slotId: text(80),
        region: regionId,
        role: v.picklist(ROLES),
        exerciseId,
        prescription,
        target,
        extraSets: int(-10, 10),
        graduatedFrom: v.optional(exerciseId),
        superset: v.optional(pairLabel),
      }),
    ),
    v.maxLength(20),
  ),
  // Keys: 'slotId|exerciseId' (per exercise), or a bare slotId in sessions saved before that.
  effort: v.record(text(160), v.picklist(EFFORTS)),
  restEndsAt: v.nullable(ts),
  restTotalSec: int(0, 86400),
  lastActivityAt: ts,
})

const setSchema = v.strictObject({
  id,
  sessionId: id,
  exerciseId,
  slotId: text(80),
  order: int(0, 200),
  kind: v.picklist(['warmup', 'work']),
  kg,
  reps: v.nullable(int(0, 200)),
  sec: v.nullable(int(0, 7200)),
  rir: v.nullable(int(0, 10)),
  doneAt: ts,
})

/** A real local calendar day ('2024-99-99' has the shape but is not one). */
const day = v.pipe(
  v.string(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/),
  v.check((s) => dayKey(parseDayKey(s)) === s, 'Not a real date'),
)

const bodyweightSchema = v.strictObject({
  date: day,
  kg: num(25, 300),
  at: ts,
})

const weekFlagSchema = v.strictObject({
  // The key of a week's first day, as weekKey writes it: anything else would never match a
  // week, or (compared as text) stay "the latest" for good.
  week: v.pipe(
    day,
    v.check((s) => weekKey(parseDayKey(s)) === s, 'Not the start of a week'),
  ),
  reason: v.picklist(['sick', 'injured', 'travel']),
})

// ---------- Diet (Khana, ADR-033) ----------
const UNITS = [
  'katori',
  'roti',
  'piece',
  'glass',
  'cup',
  'tbsp',
  'tsp',
  'handful',
  'plate',
  'slice',
  'scoop',
  'bowl',
  'g',
  'ml',
] as const
const SOURCES = ['usda', 'cofid', 'ghar', 'packet', 'proxy'] as const
const TADKA = ['low', 'normal', 'high'] as const
const SLOTS = ['nashta', 'dopahar', 'shaam', 'raat', 'sehri', 'iftar'] as const
const foodRefSchema = v.pipe(
  v.string(),
  v.regex(/^(food|custom|recipe|quick|vague):[A-Za-z0-9_-]{1,64}$/),
)
/** Per 100 g as eaten: nothing has more than 900 kcal or 100 g of any one thing. */
const per100 = v.strictObject({
  kcal: num(0, 1000),
  protein: num(0, 100),
  carbs: num(0, 100),
  fat: num(0, 100),
  fibre: num(0, 100),
})
/** One entry's totals: up to 5 kg of food. */
const totals = v.strictObject({
  kcal: num(0, 50000),
  protein: num(0, 5000),
  carbs: num(0, 5000),
  fat: num(0, 5000),
  fibre: num(0, 5000),
})
const foodItemEntries = {
  id,
  name: v.pipe(text(80), v.minLength(1)),
  aliases: v.pipe(v.array(text(60)), v.maxLength(40)),
  kind: v.picklist(['ingredient', 'dish']),
  state: v.picklist(['raw', 'cooked']),
  tags: v.pipe(
    v.array(v.picklist(['veg', 'egg', 'nonveg', 'vegan', 'jain', 'vrat'])),
    v.maxLength(6),
  ),
  per100,
  oil: v.optional(v.strictObject({ low: per100, high: per100 })),
  portions: v.pipe(
    v.array(v.strictObject({ unit: v.picklist(UNITS), grams: num(0, 5000), label: text(60) })),
    v.maxLength(20),
  ),
  source: v.picklist(SOURCES),
  refs: v.pipe(v.array(text(80)), v.maxLength(20)),
}
const foodItem = v.strictObject(foodItemEntries)

const dietProfileSchema = v.strictObject({
  id: v.literal('me'),
  enabled: v.boolean(),
  numbersMode: v.picklist(['protein_only', 'full', 'no_numbers']),
  pattern: v.picklist(['veg', 'egg', 'nonveg', 'vegan', 'jain']),
  activity: v.nullable(v.picklist(['sitting', 'on_feet', 'physical'])),
  breastfeeding: v.boolean(),
  doctorGuided: v.boolean(),
  screenedAt: v.nullable(ts),
  katoriMl: v.picklist([115, 155, 200, 360]),
  rotiAttaG: num(10, 80),
  waterOn: v.boolean(),
  tadka: v.picklist(TADKA),
  weightTrend: v.boolean(),
  adjustments: v.pipe(
    v.array(
      v.strictObject({
        day,
        kcal: int(-500, 500),
        reason: v.picklist(['fast_loss', 'fast_gain', 'slow_loss', 'slow_gain']),
      }),
    ),
    v.maxLength(200),
  ),
  // A doctor's numbers: never below the 800 kcal line (R2 §1.5).
  customTarget: v.nullable(
    v.strictObject({ kcal: v.nullable(int(800, 6000)), protein: v.nullable(int(0, 400)) }),
  ),
  checkInAskedAt: v.nullable(ts),
  pausedUntil: v.nullable(ts),
  templates: v.pipe(
    v.array(
      v.strictObject({
        id,
        name: text(80),
        items: v.pipe(
          v.array(
            v.strictObject({ foodRef: foodRefSchema, qty: num(0, 100), unit: v.picklist(UNITS) }),
          ),
          v.maxLength(30),
        ),
      }),
    ),
    v.maxLength(100),
  ),
  dismissedTemplates: v.pipe(v.array(text(2000)), v.maxLength(500)),
  spellings: v.pipe(
    v.array(v.strictObject({ text: text(40), foodRef: foodRefSchema })),
    v.maxLength(200),
  ),
  updatedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
})

const foodLogSchema = v.strictObject({
  id,
  day,
  slot: v.picklist(SLOTS),
  foodRef: foodRefSchema,
  name: text(80),
  qty: num(0, 100),
  unit: v.picklist(UNITS),
  grams: num(0, 5000),
  snapshot: v.strictObject({
    per100: v.nullable(per100),
    total: v.nullable(totals),
    oil: v.optional(v.strictObject({ low: totals, high: totals })),
    source: v.nullable(v.picklist(SOURCES)),
    proteinOnly: v.optional(v.boolean()),
  }),
  at: ts,
  planned: v.optional(v.boolean()),
})

const recipeSchema = v.strictObject({
  id,
  name: v.pipe(text(80), v.minLength(1)),
  cook: v.nullable(text(80)),
  ingredients: v.pipe(
    v.array(v.strictObject({ foodRef: foodRefSchema, name: text(80), grams: num(0, 5000) })),
    v.maxLength(60),
  ),
  tadka: v.picklist(TADKA),
  consistency: v.picklist(['patli', 'normal', 'gaadhi']),
  yieldGrams: num(1, 50000),
  food: foodItem,
  createdAt: ts,
  updatedAt: ts,
})

const customFoodSchema = v.strictObject({ ...foodItemEntries, createdAt: ts, updatedAt: ts })

const dayTypeSchema = v.strictObject({
  day,
  kind: v.picklist(['vrat', 'roza', 'nirjala', 'sick', 'travel', 'shaadi', 'untracked']),
  tradition: v.optional(
    v.picklist(['navratri', 'ekadashi', 'jain_upvas', 'karva_chauth', 'other']),
  ),
  at: ts,
})

const waterSchema = v.strictObject({ day, glasses: int(1, 40), at: ts })

/** Absent from backups made before Khana (format 2): those restore with no diet data. */
const dietSchema = v.strictObject({
  profile: v.nullable(dietProfileSchema),
  foodLogs: v.pipe(v.array(foodLogSchema), v.maxLength(200000)),
  recipes: v.pipe(v.array(recipeSchema), v.maxLength(1000)),
  customFoods: v.pipe(v.array(customFoodSchema), v.maxLength(5000)),
  dayTypes: v.pipe(v.array(dayTypeSchema), v.maxLength(10000)),
  water: v.pipe(v.array(waterSchema), v.maxLength(10000)),
})

export const backupSchema = v.strictObject({
  app: v.literal('fitaashiq'),
  format: v.literal(3),
  exportedAt: text(40),
  data: v.strictObject({
    profile: v.nullable(profileSchema),
    settings: v.nullable(settingsSchema),
    plans: v.pipe(v.array(planSchema), v.maxLength(500)),
    sessions: v.pipe(v.array(sessionSchema), v.maxLength(20000)),
    sets: v.pipe(v.array(setSchema), v.maxLength(200000)),
    bodyweights: v.pipe(v.array(bodyweightSchema), v.maxLength(20000)),
    weekFlags: v.pipe(v.array(weekFlagSchema), v.maxLength(2000)),
    diet: v.optional(dietSchema),
  }),
})

export type Backup = v.InferOutput<typeof backupSchema>

/** Cross-row checks a per-field schema can't express. */
function consistent(b: Backup): string[] {
  const issues: string[] = []
  const planIds = new Set(b.data.plans.map((p) => p.id))
  // An app backup always has a profile; without one, a restore would silently restart
  // onboarding and drop the person's identity from their own history.
  if (b.data.profile === null) issues.push('profile: missing')
  const active = b.data.settings?.activePlanId
  if (active && !planIds.has(active)) issues.push('settings.activePlanId: no such plan')
  const sessionIds = new Set(b.data.sessions.map((s) => s.id))
  if (b.data.sets.some((s) => !sessionIds.has(s.sessionId)))
    issues.push('sets: refers to a missing workout')
  if (sessionIds.size !== b.data.sessions.length) issues.push('sessions: duplicate ids')
  if (new Set(b.data.sets.map((s) => s.id)).size !== b.data.sets.length)
    issues.push('sets: duplicate ids')
  const diet = b.data.diet
  if (diet) {
    const unique = (xs: string[]) => new Set(xs).size === xs.length
    if (!unique(diet.foodLogs.map((l) => l.id))) issues.push('diet.foodLogs: duplicate ids')
    if (!unique(diet.recipes.map((r) => r.id))) issues.push('diet.recipes: duplicate ids')
    if (!unique(diet.customFoods.map((f) => f.id))) issues.push('diet.customFoods: duplicate ids')
    if (!unique(diet.dayTypes.map((t) => t.day))) issues.push('diet.dayTypes: duplicate days')
    if (!unique(diet.water.map((w) => w.day))) issues.push('diet.water: duplicate days')
    if (diet.recipes.some((r) => r.food.id !== r.id)) issues.push('diet.recipes: food id mismatch')
  }
  return issues
}

export function validateBackup(
  input: unknown,
): { ok: true; backup: Backup } | { ok: false; issues: string[] } {
  const result = v.safeParse(backupSchema, input)
  if (result.success) {
    const issues = consistent(result.output)
    return issues.length === 0 ? { ok: true, backup: result.output } : { ok: false, issues }
  }
  return {
    ok: false,
    issues: result.issues.slice(0, 5).map((i) => `${v.getDotPath(i) ?? '(root)'}: ${i.message}`),
  }
}

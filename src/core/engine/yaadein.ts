// Yaadein (ADR-027): badges for moments in the history. Derived on every read, never stored, so
// they always agree with the history (an import or a deletion moves them too).
import { region } from '../data/regions.ts'
import { daysBetween } from '../dates.ts'
import type { MuscleGroup, Sex } from '../types.ts'
import { kgToLb, type Units } from '../units.ts'
import { exercise, hasExercise, primaryRegion } from './candidates.ts'
import {
  COMEBACK_DAYS,
  keptWeeks,
  type HistorySession,
  type HistorySet,
  type WeekGoalOf,
} from './rishta.ts'

export interface YaadeinSession extends HistorySession {
  deload: boolean
  /** Set for an "Aaj ghar pe" session. */
  atHome: string | null
}

export interface YaadeinInput {
  sessions: readonly YaadeinSession[]
  sets: readonly HistorySet[]
  /** recordsBySession for these sessions and sets. */
  records: ReadonlyMap<string, readonly string[]>
  /** Today's weekly goal (streakGoalFor). */
  goal: number
  /** Each plan's default weekly goal: past weeks are judged by theirs when lower (keptWeeks). */
  planGoal?: WeekGoalOf
  paused: ReadonlySet<string>
  sex: Sex
  /** The person trains without a gym (a home or bodyweight plan): every workout is at home. */
  homeKit: boolean
  now: number
  /** The kilo badges' hints and progress are shown in these (their targets are in kg). */
  units?: Units
}

export type BadgeId =
  | 'pehla-pyaar'
  | 'das-mulaqatein'
  | 'half-century'
  | 'century'
  | 'sau-sets'
  | 'hazaar-sets'
  | 'das-hazaar-reps'
  | 'das-tonne'
  | 'sau-tonne'
  | 'pehla-record'
  | 'records-ki-baarish'
  | 'vaada-nibhaya'
  | 'mahina-saath'
  | 'teen-mahine'
  | 'saal-bhar'
  | 'wapsi'
  | 'subah-ka-tara'
  | 'raat-ka-raja'
  | 'saat-din'
  | 'leg-day'
  | 'sir-se-pair'
  | 'deload-gyaani'
  | 'ghar-ka-pyaar'

export interface Badge {
  id: BadgeId
  name: string
  /** The witty line, shown once it is unlocked. */
  line: string
  /** How to unlock it, shown while locked. */
  hint: string
  /** When it was unlocked: the start of the workout that did it. */
  unlockedAt: number | null
  /** How far along a counting badge is (have is capped at need). */
  progress: { have: number; need: number } | null
}

const LEGS: ReadonlySet<MuscleGroup> = new Set(['quads', 'hamstrings', 'glutes', 'calves'])
const ALL_GROUPS = 10
/** Start hours: 4–6 am is early morning, 9 pm–4 am is night. */
const MORNING = (h: number) => h >= 4 && h < 7
const NIGHT = (h: number) => h >= 21 || h < 4
export const LEG_SETS = 4
export const RECORDS_IN_A_MONTH = 5

function nightName(sex: Sex): string {
  if (sex === 'female') return 'Raat Ki Rani'
  if (sex === 'male') return 'Raat Ka Raja'
  return 'Raat Ka Sitara'
}

/** A running count that remembers when it first reached each target. */
class Tally {
  n = 0
  private at = new Map<number, number>()
  private readonly targets: readonly number[]
  constructor(targets: readonly number[]) {
    this.targets = targets
  }
  add(by: number, when: number) {
    this.n += by
    for (const t of this.targets) if (this.n >= t && !this.at.has(t)) this.at.set(t, when)
  }
  when(target: number): number | null {
    return this.at.get(target) ?? null
  }
}

/** Every badge, unlocked or not, in catalogue order. */
export function yaadein(input: YaadeinInput): Badge[] {
  const sessions = [...input.sessions].sort(
    (a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1),
  )
  const done = new Set(sessions.map((s) => s.id))
  const bySession = new Map<string, HistorySet[]>()
  for (const s of input.sets) {
    if (s.kind !== 'work' || !done.has(s.sessionId)) continue
    const list = bySession.get(s.sessionId)
    if (list) list.push(s)
    else bySession.set(s.sessionId, [s])
  }

  const workouts = new Tally([1, 10, 50, 100])
  const sets = new Tally([100, 1000])
  const reps = new Tally([10_000])
  const kg = new Tally([10_000, 100_000])
  const records = new Tally([1])
  const legDays = new Tally([10])
  const monthRecords = new Map<string, number>()
  let bestMonth = 0
  let rain: number | null = null
  const groups = new Set<MuscleGroup>()
  let allGroups: number | null = null
  const weekdays = new Set<number>()
  let everyDay: number | null = null
  const first = (pred: (s: YaadeinSession) => boolean) => sessions.find(pred)?.startedAt ?? null

  for (const s of sessions) {
    const when = s.startedAt
    const mine = bySession.get(s.id) ?? []
    workouts.add(1, when)
    sets.add(mine.length, when)
    let legSets = 0
    for (const x of mine) {
      const r = x.reps ?? 0
      if (r > 0) reps.add(r, when)
      if (r > 0 && (x.kg ?? 0) > 0) kg.add((x.kg ?? 0) * r, when)
      if (!hasExercise(x.exerciseId)) continue
      const group = region(primaryRegion(exercise(x.exerciseId))).group
      if (LEGS.has(group)) legSets += 1
      groups.add(group)
    }
    if (legSets >= LEG_SETS) legDays.add(1, when)
    if (allGroups === null && groups.size >= ALL_GROUPS) allGroups = when
    weekdays.add(new Date(when).getDay())
    if (everyDay === null && weekdays.size === 7) everyDay = when

    const prs = input.records.get(s.id)?.length ?? 0
    records.add(prs, when)
    const d = new Date(when)
    const month = `${String(d.getFullYear())}-${String(d.getMonth())}`
    const inMonth = (monthRecords.get(month) ?? 0) + prs
    monthRecords.set(month, inMonth)
    bestMonth = Math.max(bestMonth, inMonth)
    if (rain === null && inMonth >= RECORDS_IN_A_MONTH) rain = when
  }

  const kept = keptWeeks(sessions, input.goal, input.paused, input.now, input.planGoal)
  const bestRun = kept.reduce((m, k) => Math.max(m, k.run), 0)
  const runOf = (n: number) => kept.find((k) => k.run >= n)?.at ?? null
  const start = sessions[0]?.startedAt
  const yearOn = start === undefined ? null : first((s) => daysBetween(start, s.startedAt) >= 365)
  const comeback =
    sessions.find((s, i) => {
      const prev = sessions[i - 1]
      return prev !== undefined && daysBetween(prev.startedAt, s.startedAt) >= COMEBACK_DAYS
    })?.startedAt ?? null
  const hour = (s: YaadeinSession) => new Date(s.startedAt).getHours()
  const daysIn =
    start === undefined ? 0 : daysBetween(start, sessions[sessions.length - 1]?.startedAt ?? start)

  const count = (t: Tally, need: number) => ({
    unlockedAt: t.when(need),
    progress: { have: Math.min(need, Math.floor(t.n)), need },
  })
  const once = (at: number | null) => ({ unlockedAt: at, progress: null })
  // Kilo badges: unlocked by kg, told in the person's units. Locked, the bar never reads full.
  const imperial = input.units === 'imperial'
  const shown = (v: number) => (imperial ? kgToLb(v) : v)
  const lifted = (need: number) => {
    const unlockedAt = kg.when(need)
    const of = Math.round(shown(need))
    const have = unlockedAt !== null ? of : Math.min(of - 1, Math.floor(shown(kg.n)))
    return { unlockedAt, progress: { have, need: of } }
  }
  const liftHint = (need: number) =>
    `Kul ${Math.round(shown(need)).toLocaleString('en-IN')} ${imperial ? 'lb' : 'kg'} uthao (weight × reps).`
  const of = (have: number, need: number, at: number | null) => ({
    unlockedAt: at,
    progress: { have: Math.min(need, have), need },
  })

  return [
    {
      id: 'pehla-pyaar',
      name: 'Pehla Pyaar',
      line: 'Pehli mulaqat kabhi bhooli nahi jaati.',
      hint: 'Pehla workout poora karo.',
      ...count(workouts, 1),
    },
    {
      id: 'das-mulaqatein',
      name: 'Das Mulaqatein',
      line: 'Das baar mil chuke ho. Ab log baatein banayenge.',
      hint: '10 workouts poore karo.',
      ...count(workouts, 10),
    },
    {
      id: 'half-century',
      name: 'Half Century',
      line: 'Pachaas workouts. Bat utha ke salaam karo.',
      hint: '50 workouts poore karo.',
      ...count(workouts, 50),
    },
    {
      id: 'century',
      name: 'Century',
      line: 'Sau workouts. Poora stadium khada hoke taali baja raha hai.',
      hint: '100 workouts poore karo.',
      ...count(workouts, 100),
    },
    {
      id: 'sau-sets',
      name: 'Sau Sets',
      line: 'Sau sets, aur har ek mein thoda sa dil.',
      hint: '100 working sets log karo.',
      ...count(sets, 100),
    },
    {
      id: 'hazaar-sets',
      name: 'Hazaar Sets',
      line: 'Hazaar baar “bas ek aur”. Aur har baar nibhaya.',
      hint: '1,000 working sets log karo.',
      ...count(sets, 1000),
    },
    {
      id: 'das-hazaar-reps',
      name: 'Das Hazaar Reps',
      line: 'Das hazaar baar haan bola. Itna toh shaadi mein bhi nahi bolte.',
      hint: 'Kul 10,000 reps poore karo.',
      ...count(reps, 10_000),
    },
    {
      id: 'das-tonne',
      name: '10 Tonne Club',
      // An Asian elephant is about 4,000 kg (the equivalents table): 10 tonnes is two and a half.
      line: 'Das tonne uthaya. Dhaai haathi jitna pyaar.',
      hint: liftHint(10_000),
      ...lifted(10_000),
    },
    {
      id: 'sau-tonne',
      name: '100 Tonne Club',
      line: 'Sau tonne. Ek blue whale jitna pyaar.',
      hint: liftHint(100_000),
      ...lifted(100_000),
    },
    {
      id: 'pehla-record',
      name: 'Pehla Record',
      line: 'Naya record, naya pyaar.',
      hint: 'Kisi bhi exercise pe apna record todo.',
      ...count(records, 1),
    },
    {
      id: 'records-ki-baarish',
      name: 'Records Ki Baarish',
      line: 'Ek mahine mein paanch records. Mausam pyaar ka hai.',
      hint: 'Ek hi mahine mein 5 naye records.',
      ...of(bestMonth, RECORDS_IN_A_MONTH, rain),
    },
    {
      id: 'vaada-nibhaya',
      name: 'Vaada Nibhaya',
      line: 'Jo kaha, woh kar dikhaya.',
      hint: 'Ek hafte ka goal poora karo.',
      ...once(kept[0]?.at ?? null),
    },
    {
      id: 'mahina-saath',
      name: 'Mahina Bhar Saath',
      line: 'Chaar hafte, ek bhi vaada nahi toota.',
      hint: '4 hafte lagaataar hafte ka goal poora karo.',
      ...of(bestRun, 4, runOf(4)),
    },
    {
      id: 'teen-mahine',
      name: 'Teen Mahine Ka Saath',
      line: 'Barah hafte lagaataar. Ab toh ghar waale bhi maan gaye.',
      hint: '12 hafte lagaataar hafte ka goal poora karo.',
      ...of(bestRun, 12, runOf(12)),
    },
    {
      id: 'saal-bhar',
      name: 'Saal Bhar Saath',
      line: 'Ek saal ho gaya. Pyaar ab bhi pehle din jaisa.',
      hint: 'Pehle workout ke ek saal baad bhi saath raho.',
      ...of(daysIn, 365, yearOn),
    },
    {
      id: 'wapsi',
      name: 'Wapsi',
      line: 'Laut ke aaye ho. Gym ne bhi tumhe miss kiya.',
      hint: 'Kabhi lamba break ho jaaye (14+ din), toh wapsi pe milega.',
      ...once(comeback),
    },
    {
      id: 'subah-ka-tara',
      name: 'Subah Ka Tara',
      line: 'Suraj se pehle tum pahunch gaye.',
      hint: 'Subah 7 baje se pehle ek workout.',
      ...once(first((s) => MORNING(hour(s)))),
    },
    {
      id: 'raat-ka-raja',
      name: nightName(input.sex),
      line: 'Duniya so gayi, tumhara pyaar jaagta raha.',
      hint: 'Raat 9 baje ke baad ek workout.',
      ...once(first((s) => NIGHT(hour(s)))),
    },
    {
      id: 'saat-din',
      name: 'Saat Din, Saat Rang',
      line: 'Hafte ka har din tumhare pyaar ka gawah hai.',
      hint: 'Monday se Sunday, har din kabhi na kabhi ek workout.',
      ...of(weekdays.size, 7, everyDay),
    },
    {
      id: 'leg-day',
      name: 'Leg Day Ka Aashiq',
      line: 'Leg day kabhi skip nahi. Poora gym respect karta hai.',
      hint: `10 workouts jinme ${String(LEG_SETS)}+ leg sets hon.`,
      ...count(legDays, 10),
    },
    {
      id: 'sir-se-pair',
      name: 'Sir Se Pair Tak',
      line: 'Sir se pair tak, har muscle se pyaar.',
      hint: 'Saare 10 muscle groups train karo.',
      ...of(groups.size, ALL_GROUPS, allGroups),
    },
    {
      id: 'deload-gyaani',
      name: 'Deload Ka Gyaani',
      line: 'Aaram bhi pyaar hai. Samajhdaar aashiq.',
      hint: 'Ek deload week ka workout poora karo.',
      ...once(first((s) => s.deload)),
    },
    {
      id: 'ghar-ka-pyaar',
      name: 'Ghar Ka Pyaar',
      line: 'Gym nahi toh kya, date ghar pe hi sahi.',
      hint: 'Ghar pe ek workout karo (“Aaj ghar pe”).',
      ...once(first((s) => input.homeKit || s.atHome !== null)),
    },
  ]
}

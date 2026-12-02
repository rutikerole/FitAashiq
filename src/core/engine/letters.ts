// Muscle chitthi (ADR-027): at most one letter a week from the person's muscles, picked from the
// history by fixed rules, the same letter for the same week and history every time.
import {
  ALL_MUSCLES,
  LETTER_TEMPLATES,
  MUSCLE,
  type LetterKind,
  type LetterTemplate,
} from '../data/letters.ts'
import { region } from '../data/regions.ts'
import { addDays, daysBetween, weekKey as keyOf, weekStart } from '../dates.ts'
import type { MuscleGroup, RegionId } from '../types.ts'
import { exercise, hasExercise, primaryRegion } from './candidates.ts'
import type { HistorySession, HistorySet } from './rishta.ts'

export type { LetterKind }

/** A group the plan trains that has waited this long writes to say so. */
export const MISS_DAYS = 8
/** Working sets of one group in a week that earn a thank-you. */
export const PRAISE_SETS = 6

/** Group order: ties always resolve the same way. */
const GROUPS: readonly MuscleGroup[] = [
  'chest',
  'shoulders',
  'back',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
]

export interface LetterFacts {
  /** Any finished workout at all. */
  trained: boolean
  /** Latest working set per group, counting a group a lift trains as a main or big target. */
  lastTrained: Partial<Record<MuscleGroup, number>>
  /** Working sets this week per group, by each exercise's main target. */
  weekSets: Partial<Record<MuscleGroup, number>>
  /** This week's records, oldest first. */
  weekRecords: { exercise: string; group: MuscleGroup }[]
}

/** What the letter rules need from the history (finished sessions only). */
export function letterFacts(
  sessions: readonly HistorySession[],
  sets: readonly HistorySet[],
  records: ReadonlyMap<string, readonly string[]>,
  now: number,
): LetterFacts {
  const done = new Map(sessions.map((s) => [s.id, s]))
  const monday = weekStart(now)
  const lastTrained: Partial<Record<MuscleGroup, number>> = {}
  const weekSets: Partial<Record<MuscleGroup, number>> = {}
  for (const s of sets) {
    if (s.kind !== 'work' || !done.has(s.sessionId) || !hasExercise(s.exerciseId)) continue
    const ex = exercise(s.exerciseId)
    for (const [r, w] of Object.entries(ex.targets)) {
      if (w < 0.5) continue
      const g = region(r as RegionId).group
      lastTrained[g] = Math.max(lastTrained[g] ?? 0, s.doneAt)
    }
    if (s.doneAt >= monday) {
      const g = region(primaryRegion(ex)).group
      weekSets[g] = (weekSets[g] ?? 0) + 1
    }
  }
  const weekRecords = [...sessions]
    .filter((s) => s.startedAt >= monday)
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((s) => records.get(s.id) ?? [])
    .filter(hasExercise)
    .map((id) => ({
      exercise: exercise(id).name,
      group: region(primaryRegion(exercise(id))).group,
    }))
  return { trained: sessions.length > 0, lastTrained, weekSets, weekRecords }
}

export interface LetterInput {
  facts: LetterFacts
  /** Nickname; "Aashiq" when empty. */
  name: string
  now: number
  /** The week's key ('YYYY-MM-DD' of its Monday): the same week always picks the same words. */
  weekKey: string
  /** A deload week: only a letter that agrees with resting. */
  deload: boolean
  /**
   * Go gently (back from being ill or injured, a health or age mode): no "we miss you" letters.
   */
  gentle: boolean
  /**
   * Paused weeks (local-Monday keys). A wait that overlaps one is a time to go gently too: a
   * week off for illness, injury or travel never comes back as "we missed you" (ADR-027).
   */
  paused?: ReadonlySet<string>
  /** Groups the plan trains. */
  planGroups: readonly MuscleGroup[]
  /**
   * The letter already shown this week, if any: it stays the week's letter, kind, words and
   * numbers, unless the rules no longer allow it (see pickLetter).
   */
  kept?: KeptLetter | null
}

/** What makes a letter: enough to write it again exactly as it was first shown. */
export interface KeptLetter {
  id: string
  from: MuscleGroup | 'all'
  days?: number
  sets?: number
  exercise?: string
  /** A "miss" letter: when the group was last trained (the wait began). */
  since?: number
}

export interface Letter {
  id: string
  kind: LetterKind
  from: MuscleGroup | 'all'
  greeting: string
  body: string
  /** "Tumhare Hamstrings" */
  signoff: string
  /** Keep this to show the same letter for the rest of the week. */
  kept: KeptLetter
}

/** FNV-1a: a small, stable hash for picking words. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function pick(kind: LetterKind, group: MuscleGroup | 'all', weekKey: string): LetterTemplate {
  const fit = LETTER_TEMPLATES.filter((t) => t.kind === kind && (!t.group || t.group === group))
  const t = fit[hash(`${weekKey}|${kind}|${group}`) % fit.length]
  if (!t) throw new Error(`No letter for ${kind}`)
  return t
}

function write(
  t: LetterTemplate,
  from: MuscleGroup | 'all',
  name: string,
  tokens: { days?: number; sets?: number; exercise?: string; since?: number },
): Letter {
  const body = t.body.replace(/\{(days|sets|exercise)\}/g, (_, k: 'days' | 'sets' | 'exercise') =>
    String(tokens[k] ?? ''),
  )
  return {
    id: t.id,
    kind: t.kind,
    from,
    greeting: `Dear ${name.trim() || 'Aashiq'},`,
    body,
    signoff: from === 'all' ? ALL_MUSCLES : MUSCLE[from].yours,
    kept: { id: t.id, from, ...tokens },
  }
}

/** Any paused week from the one holding `since` to the one holding `now`. */
function pausedBetween(paused: ReadonlySet<string> | undefined, since: number, now: number) {
  if (!paused || paused.size === 0) return false
  for (let w = weekStart(since); w <= now; w = weekStart(addDays(w, 7)))
    if (paused.has(keyOf(w))) return true
  return false
}

/** A "miss" letter may be written for a wait that began at `since`. */
function mayMiss(input: LetterInput, since: number): boolean {
  return !input.gentle && !pausedBetween(input.paused, since, input.now)
}

/**
 * The week's letter as it was first shown, if the rules still allow it: a deload week still
 * gets only a deload letter (and only a deload week gets one), and a "miss" letter goes if the
 * wait turns out to need gentleness (a pause declared for it, being unwell). Its words and
 * numbers are as they were: "9 din ho gaye" on Monday still says 9 on Thursday.
 */
function again(input: LetterInput, kept: KeptLetter): Letter | null {
  const t = LETTER_TEMPLATES.find((x) => x.id === kept.id)
  if (!t || (t.group && t.group !== kept.from)) return null // the templates changed since
  if ((t.kind === 'deload') !== input.deload) return null
  if (t.kind === 'miss' && (kept.since === undefined || !mayMiss(input, kept.since))) return null
  const { id: _id, from, ...tokens } = kept
  return write(t, from, input.name, tokens)
}

/**
 * This week's letter, or null. The letter already shown this week stays, if still allowed
 * (again). Otherwise, in order: a deload week gets only a deload letter; a group the plan trains
 * that has waited MISS_DAYS or more (the longest wait) misses you, unless this is a time to go
 * gently or the wait overlaps a paused week; then a record this week (the latest); then the
 * group trained most this week, from PRAISE_SETS sets.
 */
export function pickLetter(input: LetterInput): Letter | null {
  const { facts, name, now, weekKey } = input
  if (!facts.trained) return null
  const shown = input.kept ? again(input, input.kept) : null
  if (shown) return shown
  if (input.deload) return write(pick('deload', 'all', weekKey), 'all', name, {})

  let longest: { group: MuscleGroup; days: number } | null = null
  for (const g of GROUPS) {
    const last = facts.lastTrained[g]
    if (!input.planGroups.includes(g) || last === undefined) continue
    const days = daysBetween(last, now)
    if (days >= MISS_DAYS && (!longest || days > longest.days)) longest = { group: g, days }
  }
  if (longest) {
    // Several groups waiting just as long (the whole body after a break): take turns by week.
    const tied = GROUPS.filter(
      (g) =>
        input.planGroups.includes(g) &&
        facts.lastTrained[g] !== undefined &&
        daysBetween(facts.lastTrained[g] ?? 0, now) === longest.days,
    )
    const group = tied[hash(weekKey) % tied.length] ?? longest.group
    const since = facts.lastTrained[group] ?? now
    if (mayMiss(input, since))
      return write(pick('miss', group, weekKey), group, name, { days: longest.days, since })
  }

  const record = facts.weekRecords[facts.weekRecords.length - 1]
  if (record)
    return write(pick('record', record.group, weekKey), record.group, name, {
      exercise: record.exercise,
    })

  let most: { group: MuscleGroup; sets: number } | null = null
  for (const g of GROUPS) {
    const n = facts.weekSets[g] ?? 0
    if (n >= PRAISE_SETS && (!most || n > most.sets)) most = { group: g, sets: n }
  }
  if (most) return write(pick('praise', most.group, weekKey), most.group, name, { sets: most.sets })
  return null
}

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
import { daysBetween, weekStart } from '../dates.ts'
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
   * Go gently (back from being ill or injured, a paused week, a health or age mode): no
   * "we miss you" letters.
   */
  gentle: boolean
  /** Groups the plan trains. */
  planGroups: readonly MuscleGroup[]
}

export interface Letter {
  id: string
  kind: LetterKind
  from: MuscleGroup | 'all'
  greeting: string
  body: string
  /** "Tumhare Hamstrings" */
  signoff: string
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
  tokens: { days?: number; sets?: number; exercise?: string },
): Letter {
  const body = t.body.replace(/\{(days|sets|exercise)\}/g, (_, k: keyof typeof tokens) =>
    String(tokens[k] ?? ''),
  )
  return {
    id: t.id,
    kind: t.kind,
    from,
    greeting: `Dear ${name.trim() || 'Aashiq'},`,
    body,
    signoff: from === 'all' ? ALL_MUSCLES : MUSCLE[from].yours,
  }
}

/**
 * This week's letter, or null. In order: a deload week gets only a deload letter; a group the
 * plan trains that has waited MISS_DAYS or more (the longest wait) misses you, unless this is a
 * time to go gently; then a record this week (the latest); then the group trained most this
 * week, from PRAISE_SETS sets.
 */
export function pickLetter(input: LetterInput): Letter | null {
  const { facts, name, now, weekKey } = input
  if (!facts.trained) return null
  if (input.deload) return write(pick('deload', 'all', weekKey), 'all', name, {})

  if (!input.gentle) {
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
      return write(pick('miss', group, weekKey), group, name, { days: longest.days })
    }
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

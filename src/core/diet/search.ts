// Hinglish food search that forgives spelling (R3 §3.3d). Deterministic and offline: every name
// and alias is reduced to a strict key and a loose key once, when the index is built; a query goes
// through the same pipeline and is matched by a linear scan with an early-exit edit distance.
import type { CustomFood, DayTypeKind, DietPattern, LearnedSpelling, Recipe } from './model.ts'
import { foodRef } from './model.ts'
import type { FoodItem } from './types.ts'

/** Lowercase, accents stripped, anything but letters and digits turned into single spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function strictWord(word: string): string {
  let w = word
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/(ay|ey)$/, 'e')
    .replace(/([a-z])\1+/g, '$1')
  if (w.length > 2 && /[aeiou]$/.test(w)) w = w.slice(0, -1)
  return w
}

/** "paneer", "panir", "panneer" → "panir"; "anda", "ande", "anday" → "and" (R3 §3.3d). */
export function strictKey(s: string): string {
  return normalize(s).split(' ').filter(Boolean).map(strictWord).join(' ')
}

/** The strict key without aspiration or vowel colour: "chhole", "chole", "cholay" → "cul". */
export function looseKey(s: string): string {
  return strictKey(s)
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/ch/g, 'c')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/sh/g, 's')
    .replace(/h/g, '')
    .replace(/y/g, 'i')
    .replace(/e/g, 'i')
    .replace(/o/g, 'u')
    .replace(/([a-z])\1+/g, '$1')
}

/**
 * Optimal-string-alignment distance (Damerau–Levenshtein with adjacent swaps), giving up as soon
 * as it must exceed `max`: most keys are rejected after a row or two.
 */
export function editDistance(a: string, b: string, max: number): number {
  const m = a.length
  const n = b.length
  if (Math.abs(m - n) > max) return max + 1
  if (a === b) return 0
  if (n + 1 > ROW) return slowDistance(a, b, max)
  // Three reused rows (two back, one back, this one): no allocation per call.
  let p2 = R0
  let p1 = R1
  let cur = R2
  for (let j = 0; j <= n; j++) p1[j] = j
  for (let i = 1; i <= m; i++) {
    cur[0] = i
    let rowMin = i
    const ai = a.charCodeAt(i - 1)
    const ai1 = i > 1 ? a.charCodeAt(i - 2) : -1
    for (let j = 1; j <= n; j++) {
      const bj = b.charCodeAt(j - 1)
      const del = (p1[j] as number) + 1
      const ins = (cur[j - 1] as number) + 1
      const sub = (p1[j - 1] as number) + (ai === bj ? 0 : 1)
      let v = del < ins ? del : ins
      if (sub < v) v = sub
      if (j > 1 && ai === b.charCodeAt(j - 2) && ai1 === bj) {
        const t = (p2[j - 2] as number) + 1
        if (t < v) v = t
      }
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    const old = p2
    p2 = p1
    p1 = cur
    cur = old
  }
  return p1[n] as number
}
const ROW = 64
const R0 = new Int32Array(ROW)
const R1 = new Int32Array(ROW)
const R2 = new Int32Array(ROW)
/** Names longer than the reused rows (rare): the same algorithm with fresh rows. */
function slowDistance(a: string, b: string, max: number): number {
  let p2: number[] = []
  let p1 = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(
        (p1[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (p1[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, (p2[j - 2] ?? 0) + 1)
      cur.push(v)
    }
    if (Math.min(...cur) > max) return max + 1
    p2 = p1
    p1 = cur
  }
  return p1[b.length] ?? max + 1
}

/** ≤ 1 edit up to 5 letters, ≤ 2 beyond (R3 §3.3d). */
export const maxEdits = (key: string) => (key.replace(/ /g, '').length <= 5 ? 1 : 2)

interface Entry {
  ref: string
  text: string
  strict: string
  loose: string
  words: string[]
}

export interface SearchIndex {
  entries: Entry[]
  foods: Map<string, FoodItem>
}

export interface Source {
  ref: string
  food: FoodItem
}

/** Built-in foods, the person's "Packet se" foods and their recipes, as search sources. */
export function sourcesOf(
  builtIn: readonly FoodItem[],
  custom: readonly CustomFood[] = [],
  recipes: readonly Recipe[] = [],
): Source[] {
  return [
    ...builtIn.map((food) => ({ ref: foodRef('food', food.id), food })),
    ...custom.map((food) => ({ ref: foodRef('custom', food.id), food })),
    ...recipes.map((r) => ({ ref: foodRef('recipe', r.id), food: r.food })),
  ]
}

/** Builds the index once (per food list); learned spellings become the person's own aliases. */
export function buildIndex(
  sources: readonly Source[],
  learned: readonly LearnedSpelling[] = [],
): SearchIndex {
  const foods = new Map<string, FoodItem>()
  const entries: Entry[] = []
  const add = (ref: string, text: string) => {
    const t = normalize(text)
    if (!t) return
    const strict = strictKey(t)
    entries.push({ ref, text: t, strict, loose: looseKey(t), words: strict.split(' ') })
  }
  for (const { ref, food } of sources) {
    foods.set(ref, food)
    add(ref, food.name)
    for (const a of food.aliases) add(ref, a)
  }
  for (const l of learned) if (foods.has(l.foodRef)) add(l.foodRef, l.text)
  return { entries, foods }
}

export interface SearchHit {
  ref: string
  food: FoodItem
  /** 0 exact alias · 1 same strict key · 2 prefix · 3 within the edit limit · 4 loose key. */
  tier: 0 | 1 | 2 | 3 | 4
  dist: number
  /** The name or alias that matched. */
  matched: string
}

export interface SearchOptions {
  limit?: number
  /** How often the person logged each ref: familiar foods rank first within a tier. */
  freq?: ReadonlyMap<string, number>
  /** Foods that don't fit the person's pattern are still found, ranked lower (R3 §3.6). */
  pattern?: DietPattern
  /** On a vrat day, vrat foods rank first. */
  dayKind?: DayTypeKind
}

function match(e: Entry, q: string, qStrict: string, qLoose: string, max: number) {
  if (e.text === q) return { tier: 0 as const, dist: 0 }
  if (e.strict === qStrict) return { tier: 1 as const, dist: 0 }
  if (qStrict.length >= 2 && (e.strict.startsWith(qStrict) || e.strict.includes(` ${qStrict}`)))
    return { tier: 2 as const, dist: e.strict.length - qStrict.length }
  if (qStrict.length >= 3) {
    const d = editDistance(e.strict, qStrict, max)
    if (d <= max) return { tier: 3 as const, dist: d }
    // One word of a longer name ("panner" → "Paneer bhurji"), one step behind a whole match.
    if (e.words.length > 1 && !qStrict.includes(' ')) {
      let wd = max + 1
      for (const w of e.words) {
        const d1 = editDistance(w, qStrict, max)
        if (d1 < wd) wd = d1
      }
      if (wd <= max) return { tier: 3 as const, dist: wd + 1 }
    }
  }
  if (
    qLoose.length >= 2 &&
    (e.loose === qLoose || e.loose.startsWith(qLoose) || e.loose.includes(` ${qLoose}`))
  )
    return { tier: 4 as const, dist: Math.abs(e.loose.length - qLoose.length) }
  return null
}

export function search(index: SearchIndex, query: string, opts: SearchOptions = {}): SearchHit[] {
  const q = normalize(query)
  if (!q) return []
  const qStrict = strictKey(q)
  const qLoose = looseKey(q)
  const max = maxEdits(qStrict)
  const best = new Map<string, SearchHit>()
  for (const e of index.entries) {
    const m = match(e, q, qStrict, qLoose, max)
    if (!m) continue
    const had = best.get(e.ref)
    if (had && (had.tier < m.tier || (had.tier === m.tier && had.dist <= m.dist))) continue
    const food = index.foods.get(e.ref)
    if (food) best.set(e.ref, { ref: e.ref, food, tier: m.tier, dist: m.dist, matched: e.text })
  }
  const freq = opts.freq
  const misfit = (f: FoodItem) => (opts.pattern && !f.tags.includes(opts.pattern) ? 1 : 0)
  const offDay = (f: FoodItem) => (opts.dayKind === 'vrat' && !f.tags.includes('vrat') ? 1 : 0)
  return [...best.values()]
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        offDay(a.food) - offDay(b.food) ||
        misfit(a.food) - misfit(b.food) ||
        (freq?.get(b.ref) ?? 0) - (freq?.get(a.ref) ?? 0) ||
        a.dist - b.dist ||
        a.food.name.length - b.food.name.length ||
        (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0),
    )
    .slice(0, opts.limit ?? 8)
}

/** A confident match: the exact alias, or the same strict key ("panner" = "paneer"). */
export const isStrong = (h: SearchHit | undefined): h is SearchHit =>
  h !== undefined && (h.tier <= 1 || (h.tier === 3 && h.dist <= 1 && h.matched.length >= 4))

// ---------- Learning the person's own spellings (R3 §3.3d) ----------
export const MAX_SPELLINGS = 200

/** Learn when a typed word found nothing confident and the person then picked a food. */
export function shouldLearn(query: string, hits: readonly SearchHit[], pickedRef: string): boolean {
  const q = normalize(query)
  if (q.length < 3 || q.length > 40) return false
  return !hits.some((h) => h.ref === pickedRef && h.tier <= 1)
}

/** Adds (or moves to newest) one spelling; the oldest falls off past 200. */
export function learnSpelling(
  list: readonly LearnedSpelling[],
  text: string,
  ref: string,
): LearnedSpelling[] {
  const t = normalize(text)
  const kept = list.filter((l) => normalize(l.text) !== t)
  return [...kept, { text: t, foodRef: ref }].slice(-MAX_SPELLINGS)
}

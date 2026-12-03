// "Bol-chaal" parsing (R3 §3.3d): "do roti dedh katori dal" → Roti ×2, Dal · 1½ katori.
// Deterministic and offline. Number words, unit words (with misspellings) and separators are
// read here; food names are resolved against the search index, splitting "dal sabzi" into two.
// Also here: household units to grams, and the nutrient snapshot a log is saved with.
import type { KatoriMl, LogSnapshot, TadkaLevel } from './model.ts'
import {
  editDistance,
  isStrong,
  normalize,
  search,
  type SearchHit,
  type SearchIndex,
} from './search.ts'
import type { FoodItem, Nutrients, PortionUnit } from './types.ts'

// ---------- Numbers ----------
export const NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  aek: 1,
  one: 1,
  a: 1,
  do: 2,
  two: 2,
  teen: 3,
  tin: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  che: 6,
  chah: 6,
  six: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  das: 10,
  aadha: 0.5,
  aadhi: 0.5,
  adha: 0.5,
  adhi: 0.5,
  aadhe: 0.5,
  half: 0.5,
  full: 1,
  pauna: 0.75,
  paune: 0.75,
  pona: 0.75,
  quarter: 0.25,
  dedh: 1.5,
  derh: 1.5,
  dhed: 1.5,
  dhai: 2.5,
  dhaai: 2.5,
  adhai: 2.5,
  dhaee: 2.5,
  sawa: 1.25,
  sava: 1.25,
}
/** Words that change the next number: "sawa do" 2¼, "paune do" 1¾, "saade teen" 3½. */
const MODIFIERS: Record<string, (n: number) => number> = {
  sawa: (n) => n + 0.25,
  sava: (n) => n + 0.25,
  paune: (n) => n - 0.25,
  pone: (n) => n - 0.25,
  saade: (n) => n + 0.5,
  sadhe: (n) => n + 0.5,
  saadhe: (n) => n + 0.5,
}

function numberAt(token: string | undefined): number | null {
  if (token === undefined) return null
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token)
  const frac = /^(\d+)\/(\d+)$/.exec(token)
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2])
  return NUMBER_WORDS[token] ?? null
}

/** A quantity starting at tokens[i], and how many tokens it used. */
function readQty(tokens: readonly string[], i: number): { value: number; len: number } | null {
  const t = tokens[i]
  if (t === undefined) return null
  const range = /^([a-z]+|\d+)-([a-z]+|\d+)$/.exec(t) // "ek-do" reads as 1.5
  if (range) {
    const a = numberAt(range[1])
    const b = numberAt(range[2])
    if (a !== null && b !== null && b > a) return { value: (a + b) / 2, len: 1 }
  }
  const mod = MODIFIERS[t]
  const next = numberAt(tokens[i + 1])
  if (mod && next !== null && next >= 1) return { value: mod(next), len: 2 }
  const v = numberAt(t)
  if (v === null) return null
  // "ek do roti", "do teen roti": two neighbouring numbers read as a range too.
  if (next !== null && Number.isInteger(v) && next === v + 1) return { value: v + 0.5, len: 2 }
  return { value: v, len: 1 }
}

// ---------- Units ----------
export const UNIT_WORDS: Record<string, PortionUnit> = {
  katori: 'katori',
  katoree: 'katori',
  katory: 'katori',
  katora: 'katori',
  kattori: 'katori',
  vati: 'katori',
  wati: 'katori',
  bowl: 'bowl',
  bowel: 'bowl',
  roti: 'roti',
  chapati: 'roti',
  chapathi: 'roti',
  phulka: 'roti',
  rotli: 'roti',
  piece: 'piece',
  peice: 'piece',
  pc: 'piece',
  pcs: 'piece',
  pis: 'piece',
  tukda: 'piece',
  tukde: 'piece',
  nag: 'piece',
  packet: 'piece',
  glass: 'glass',
  glas: 'glass',
  gilaas: 'glass',
  gilas: 'glass',
  cup: 'cup',
  kap: 'cup',
  mug: 'cup',
  chammach: 'tbsp',
  chamach: 'tbsp',
  chamcha: 'tbsp',
  spoon: 'tbsp',
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  mutthi: 'handful',
  muthi: 'handful',
  mutti: 'handful',
  handful: 'handful',
  plate: 'plate',
  plet: 'plate',
  pleat: 'plate',
  slice: 'slice',
  slise: 'slice',
  scoop: 'scoop',
  skoop: 'scoop',
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  gr: 'g',
  ml: 'ml',
  mls: 'ml',
}
/** Unit words that are also foods: "do roti" is two rotis. */
const FOOD_UNITS = new Set<PortionUnit>(['roti'])

/** A unit word, forgiving one typo in words of 5+ letters and a plural "s". */
export function unitOf(token: string): PortionUnit | null {
  const t = token.toLowerCase()
  const exact = UNIT_WORDS[t] ?? (t.endsWith('s') ? UNIT_WORDS[t.slice(0, -1)] : undefined)
  if (exact) return exact
  if (t.length < 5) return null
  for (const [word, unit] of Object.entries(UNIT_WORDS))
    if (word.length >= 5 && editDistance(word, t, 1) <= 1) return unit
  return null
}

// ---------- Parsing ----------
export interface ParsedItem {
  qty: number
  unit: PortionUnit | null
  /** The food words, as typed (normalised). */
  name: string
}

const SEPARATORS = /\s*(?:,|\+|&|;|\band\b|\baur\b|\bwith\b|\bke saath\b|\bke sath\b|\bsaath\b)\s*/g

/**
 * Splits free text into items. A number starts a new item; a unit word sets the item's unit; the
 * rest is the food's name. A number with nothing after it is a name ("ek katori dhai" is dahi).
 */
export function parseText(text: string): ParsedItem[] {
  const out: ParsedItem[] = []
  const chunks = text
    .toLowerCase()
    .replace(/½/g, ' 0.5 ')
    .replace(/(\d)\s*(g|gm|gms|gram|grams|ml)\b/g, '$1 $2')
    .split(SEPARATORS)
  for (const chunk of chunks) {
    const tokens = chunk
      .replace(/[^a-z0-9./\- ]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
    let cur: { qty: number | null; unit: PortionUnit | null; unitWord: string; words: string[] } = {
      qty: null,
      unit: null,
      unitWord: '',
      words: [],
    }
    const close = () => {
      const words = cur.words.length
        ? cur.words
        : cur.unit && FOOD_UNITS.has(cur.unit)
          ? [cur.unitWord]
          : []
      // A bare number ("2") names nothing; a number word may be a food ("dhai" is often dahi).
      if (words.length && !words.every((w) => /^[\d./-]+$/.test(w)))
        out.push({ qty: cur.qty ?? 1, unit: cur.unit, name: normalize(words.join(' ')) })
      cur = { qty: null, unit: null, unitWord: '', words: [] }
    }
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i] ?? ''
      const q = readQty(tokens, i)
      if (q && i + q.len < tokens.length) {
        if (cur.words.length || cur.qty !== null || cur.unit !== null) close()
        cur.qty = q.value
        i += q.len - 1
        continue
      }
      const unit = cur.words.length === 0 && cur.unit === null ? unitOf(tok) : null
      if (unit) {
        cur.unit = unit
        cur.unitWord = tok
        continue
      }
      cur.words.push(tok)
    }
    close()
  }
  return out
}

export interface ResolvedItem {
  qty: number
  unit: PortionUnit | null
  query: string
  hits: SearchHit[]
  /** One clear match: Enter can log it. Otherwise the sheet asks ("Sabzi?"). */
  confident: boolean
}

/**
 * Matches each item's name against the index. A name with no confident match as a whole is split
 * at its longest confident prefix: "rajma chawal" stays the combo if one exists, "dal sabzi"
 * becomes dal and sabzi. The quantity and unit belong to the first part.
 */
export function resolveItems(
  items: readonly ParsedItem[],
  index: SearchIndex,
  search_: (q: string) => SearchHit[] = (q) => search(index, q, { limit: 5 }),
): ResolvedItem[] {
  const out: ResolvedItem[] = []
  for (const item of items) {
    const words = item.name.split(' ')
    let i = 0
    let first = true
    while (i < words.length) {
      let found: { j: number; hits: SearchHit[] } | null = null
      for (let j = words.length; j > i; j--) {
        const hits = search_(words.slice(i, j).join(' '))
        if (isStrong(hits[0])) {
          found = { j, hits }
          break
        }
      }
      if (!found) found = { j: words.length, hits: search_(words.slice(i).join(' ')) }
      const top = found.hits[0]
      const second = found.hits[1]
      out.push({
        qty: first ? item.qty : 1,
        unit: first ? item.unit : null,
        query: words.slice(i, found.j).join(' '),
        hits: found.hits,
        confident:
          isStrong(top) && !(second && second.tier === top.tier && second.dist === top.dist),
      })
      first = false
      i = found.j
    }
  }
  return out
}

// ---------- Household units to grams (DIET_BRIEF decision 4) ----------
/** NIN standards: katori 200 ml, glass 250 ml, cup 200 ml (never the 240 ml US cup). */
export const STANDARD_ML: Partial<Record<PortionUnit, number>> = {
  katori: 200,
  bowl: 360,
  glass: 250,
  cup: 200,
  tbsp: 15,
  tsp: 5,
  ml: 1,
}
/** Roti size by atta: 20 phulka, 30 normal, 40 badi. Portions in the data are for 30 g. */
export const ROTI_ATTA_STANDARD_G = 30

export interface Calibration {
  katoriMl: KatoriMl
  rotiAttaG: number
}

export interface ResolvedPortion {
  grams: number
  unit: PortionUnit
  /** No portion of that unit for this food: the default portion was used instead. */
  assumed: boolean
}

/**
 * Grams for `qty` of `unit` of a food. The food's own portion for the unit is used when there is
 * one, scaled to the person's katori and roti ("Meri katori, meri roti"); otherwise a volume unit
 * converts at about 1 g per ml, and anything else falls back to the default portion.
 */
export function portionGrams(
  food: FoodItem,
  qty: number,
  unit: PortionUnit | null,
  cal: Calibration = { katoriMl: 200, rotiAttaG: ROTI_ATTA_STANDARD_G },
): ResolvedPortion {
  const scale = (u: PortionUnit) =>
    u === 'katori' ? cal.katoriMl / 200 : u === 'roti' ? cal.rotiAttaG / ROTI_ATTA_STANDARD_G : 1
  if (unit === 'g') return { grams: qty, unit, assumed: false }
  const own = unit === null ? food.portions[0] : food.portions.find((p) => p.unit === unit)
  if (own) return { grams: qty * own.grams * scale(own.unit), unit: own.unit, assumed: false }
  const ml = unit === null ? undefined : STANDARD_ML[unit]
  if (unit !== null && ml !== undefined)
    return { grams: qty * ml * scale(unit), unit, assumed: false }
  const def = food.portions[0]
  return {
    grams: qty * (def?.grams ?? 100),
    unit: def?.unit ?? 'g',
    assumed: true,
  }
}

// ---------- Snapshots and honest rounding (DIET_BRIEF decision 5) ----------
const times = (n: Nutrients, grams: number): Nutrients => {
  const k = grams / 100
  const r = (x: number) => Math.round(x * k * 10) / 10
  return {
    kcal: r(n.kcal),
    protein: r(n.protein),
    carbs: r(n.carbs),
    fat: r(n.fat),
    fibre: r(n.fibre),
  }
}

/** Per 100 g at a tadka level: dishes with an oil range use it; everything else is as-is. */
export function per100At(food: FoodItem, tadka: TadkaLevel): Nutrients {
  if (tadka === 'low' && food.oil) return food.oil.low
  if (tadka === 'high' && food.oil) return food.oil.high
  return food.per100
}

/** What a log is saved with, so a later data update never rewrites it. */
export function snapshotOf(
  food: FoodItem,
  grams: number,
  tadka: TadkaLevel = 'normal',
): LogSnapshot {
  const per100 = per100At(food, tadka)
  return {
    per100,
    total: times(per100, grams),
    ...(food.oil
      ? { oil: { low: times(food.oil.low, grams), high: times(food.oil.high, grams) } }
      : {}),
    source: food.source,
  }
}

/** A "Sirf protein likho" log: protein known, energy unknown (not zero). */
export function proteinOnlySnapshot(protein: number): LogSnapshot {
  return {
    per100: null,
    total: { kcal: 0, protein, carbs: 0, fat: 0, fibre: 0 },
    source: null,
    proteinOnly: true,
  }
}

/** Every value is "≈": energy to 10 kcal, protein to 1 g. */
export function approx(n: Pick<Nutrients, 'kcal' | 'protein'>): { kcal: number; protein: number } {
  return { kcal: Math.round(n.kcal / 10) * 10, protein: Math.round(n.protein) }
}

/** "≈150 kcal · tel ke hisaab se 120–190" (DIET_BRIEF decision 5). */
export function oilRange(s: LogSnapshot): { kcal: number; low: number; high: number } | null {
  if (!s.total || !s.oil) return null
  const r = (x: number) => Math.round(x / 10) * 10
  return { kcal: r(s.total.kcal), low: r(s.oil.low.kcal), high: r(s.oil.high.kcal) }
}

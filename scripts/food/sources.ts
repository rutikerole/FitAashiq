// Readers for the downloaded source datasets (ADR-032). Developer-run only: the raw files live
// in a scratch folder and are never committed. Each reader returns rows in one shape.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseCsv, readSheet, readZip, zipEntry } from './zip.ts'

/** The exact files the build reads, as downloaded (URLs and dates are in ADR-032). */
export const FILES = {
  sr: 'FoodData_Central_sr_legacy_food_csv_2018-04.zip',
  foundation: 'FoodData_Central_foundation_food_json_2026-10-29.zip',
  fndds: 'FoodData_Central_survey_food_json_2024-10-31.zip',
  cofid: 'McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx',
} as const

export interface SourceRow {
  /** 'sr:<id>', 'ff:<id>', 'fn:<id>' or 'cofid:<code>' */
  key: string
  desc: string
  /** g per 100 g; undefined = the source has no value */
  water?: number
  kcal?: number
  protein?: number
  fat?: number
  /** Available carbohydrate (USDA: by difference minus fibre; CoFID: as published). */
  carbs?: number
  /** USDA only: carbohydrate by difference, which includes fibre. Kept so that an imputed fibre
   * value can be taken out of it too. */
  carbsByDifference?: number
  fibre?: number
  /** Which energy value was used: '1008' (SR/FNDDS energy), '2048'/'2047' (Foundation Atwater
   * specific/general) or 'KCALS' (CoFID). */
  energyFrom?: string
  /** CoFID "Main data references", for the NIN provenance filter. */
  reference?: string
  /** Household measures from the source: modifier → grams. */
  portions: Map<string, number>
}

const num = (s: string | undefined): number | undefined => {
  if (s === undefined) return undefined
  const t = s.trim()
  if (t === '' || t === 'N') return undefined
  if (t === 'Tr') return 0
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

/** USDA "carbohydrate, by difference" includes fibre; Khana stores available carbohydrate. */
function usdaCarbs(byDiff?: number, fibre?: number): number | undefined {
  if (byDiff === undefined) return undefined
  return Math.max(0, byDiff - (fibre ?? 0))
}

function readSr(path: string): SourceRow[] {
  const zip = readZip(path)
  const foods = parseCsv(zipEntry(zip, '/food.csv')).slice(1)
  const values = new Map<string, Map<string, number>>()
  for (const r of parseCsv(zipEntry(zip, '/food_nutrient.csv')).slice(1)) {
    const [, id, nutrient, amount] = r
    if (!id || !nutrient) continue
    let m = values.get(id)
    if (!m) values.set(id, (m = new Map<string, number>()))
    const n = num(amount)
    if (n !== undefined) m.set(nutrient, n)
  }
  const portions = new Map<string, Map<string, number>>()
  for (const r of parseCsv(zipEntry(zip, '/food_portion.csv')).slice(1)) {
    const id = r[1] ?? ''
    const amount = num(r[3]) ?? 1
    const grams = num(r[7])
    if (grams === undefined || amount <= 0) continue
    let m = portions.get(id)
    if (!m) portions.set(id, (m = new Map<string, number>()))
    m.set((r[6] ?? '').trim(), grams / amount)
  }
  return foods.map((f) => {
    const id = f[0] ?? ''
    const v = values.get(id) ?? new Map<string, number>()
    const fibre = v.get('1079')
    return {
      key: `sr:${id}`,
      desc: f[2] ?? '',
      water: v.get('1051'),
      kcal: v.get('1008'),
      protein: v.get('1003'),
      fat: v.get('1004'),
      carbs: usdaCarbs(v.get('1005'), fibre),
      carbsByDifference: v.get('1005'),
      fibre,
      energyFrom: '1008',
      portions: portions.get(id) ?? new Map(),
    }
  })
}

interface FdcJsonFood {
  fdcId: number
  description: string
  foodNutrients: { nutrient?: { id?: number }; amount?: number }[]
  foodPortions?: {
    amount?: number
    gramWeight?: number
    modifier?: string
    portionDescription?: string
  }[]
}

function readFdcJson(path: string, key: string, prefix: 'ff' | 'fn'): SourceRow[] {
  const zip = readZip(path)
  const [name] = [...zip.keys()].filter((n) => n.endsWith('.json'))
  if (!name) throw new Error(`${path}: no JSON inside`)
  const data = JSON.parse(zipEntry(zip, name)) as Record<string, FdcJsonFood[]>
  return (data[key] ?? []).map((f) => {
    const v = new Map<number, number>()
    for (const n of f.foodNutrients)
      if (n.nutrient?.id !== undefined && typeof n.amount === 'number')
        v.set(n.nutrient.id, n.amount)
    const energy: [number | undefined, string][] = [
      [v.get(1008), '1008'],
      [v.get(2048), '2048'],
      [v.get(2047), '2047'],
    ]
    const [kcal, energyFrom] = energy.find(([x]) => x !== undefined) ?? [undefined, undefined]
    const fibre = v.get(1079)
    const portions = new Map<string, number>()
    for (const p of f.foodPortions ?? []) {
      const label = (p.modifier ?? p.portionDescription ?? '').trim()
      if (p.gramWeight && label) portions.set(label, p.gramWeight / (p.amount || 1))
    }
    return {
      key: `${prefix}:${f.fdcId}`,
      desc: f.description,
      water: v.get(1051),
      kcal,
      protein: v.get(1003),
      fat: v.get(1004),
      carbs: usdaCarbs(v.get(1005), fibre),
      carbsByDifference: v.get(1005),
      fibre,
      energyFrom,
      portions,
    }
  })
}

function readCofid(path: string): SourceRow[] {
  const rows = readSheet(path, '1.3 Proximates')
  const head = rows[0] ?? []
  const col = (name: string) => {
    const i = head.indexOf(name)
    if (i < 0) throw new Error(`CoFID: no column "${name}"`)
    return i
  }
  const c = {
    code: col('Food Code'),
    name: col('Food Name'),
    ref: col('Main data references'),
    water: col('Water (g)'),
    protein: col('Protein (g)'),
    fat: col('Fat (g)'),
    carbs: col('Carbohydrate (g)'),
    kcal: col('Energy (kcal) (kcal)'),
    aoac: col('AOAC fibre (g)'),
  }
  return rows
    .slice(3)
    .filter((r) => r[c.code])
    .map((r) => ({
      key: `cofid:${r[c.code] ?? ''}`,
      desc: r[c.name] ?? '',
      water: num(r[c.water]),
      kcal: num(r[c.kcal]),
      protein: num(r[c.protein]),
      fat: num(r[c.fat]),
      carbs: num(r[c.carbs]),
      fibre: num(r[c.aoac]),
      energyFrom: 'KCALS',
      reference: r[c.ref] ?? '',
      portions: new Map(),
    }))
}

/** Every row of every source, by key. */
export function loadSources(dir: string): Map<string, SourceRow> {
  for (const f of Object.values(FILES))
    if (!existsSync(join(dir, f)))
      throw new Error(`missing ${f} in ${dir} (see ADR-032 for the URL)`)
  const all = [
    ...readSr(join(dir, FILES.sr)),
    ...readFdcJson(join(dir, FILES.foundation), 'FoundationFoods', 'ff'),
    ...readFdcJson(join(dir, FILES.fndds), 'SurveyFoods', 'fn'),
    ...readCofid(join(dir, FILES.cofid)),
  ]
  return new Map(all.map((r) => [r.key, r]))
}

/** CoFID rows that cite NIN's "Nutritive Value of Indian Foods" (or any NIN/ICMR/IFCT work)
 * carry data we may not ship (R1 §2, §5.1). The build refuses them. */
export const NIN_REFERENCE =
  /Gopalan|Nutritive value of Indian|National Inst|\bNIN\b|ICMR|IFCT|Indian Food Composition/i

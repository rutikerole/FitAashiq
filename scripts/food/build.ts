// Khana food-data build (ADR-032). Developer-run, never in CI or on the phone:
//
//   node scripts/food/build.ts <folder with the downloaded USDA and CoFID files>
//       reads the sources, writes src/modules/diet/data/{ingredients,provenance,yields}.json,
//       then composes every recipe into src/modules/diet/data/foods.json.
//   node scripts/food/build.ts --dishes
//       recomposes foods.json from the committed ingredients.json alone (after a recipe edit).
//
// The source files are never committed; their exact URLs and download dates are in ADR-032.
import { writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import {
  ML,
  YIELD,
  roundNutrients,
  toPortion,
  type YieldName,
} from '../../src/core/diet/compose.ts'
import type { DietTag, FoodItem, Nutrients, Portion } from '../../src/core/diet/types.ts'
import { buildFoods, serialiseFoods } from './foods.ts'
import { INGREDIENTS, type Cls, type IngredientSpec, type SpecPortion } from './ingredients.ts'
import { loadSources, NIN_REFERENCE, type SourceRow } from './sources.ts'

export const DATA = fileURLToPath(new URL('../../src/modules/diet/data/', import.meta.url))

/** The diet patterns an ingredient of a given class fits (vrat is added separately). */
export function tagsFor(cls: Cls, vrat = false): DietTag[] {
  const fits: Record<Cls, DietTag[]> = {
    plant: ['veg', 'egg', 'nonveg', 'vegan', 'jain'],
    root: ['veg', 'egg', 'nonveg', 'vegan'],
    fungus: ['veg', 'egg', 'nonveg', 'vegan'],
    dairy: ['veg', 'egg', 'nonveg', 'jain'],
    honey: ['veg', 'egg', 'nonveg'],
    egg: ['egg', 'nonveg'],
    meat: ['nonveg'],
  }
  const tags = [...fits[cls]]
  if (vrat && tags.includes('veg')) tags.push('vrat')
  return tags
}

const VOLUME = ['katori', 'glass', 'cup', 'bowl', 'tbsp', 'tsp'] as const
type VolumeUnit = (typeof VOLUME)[number]
const isVolume = (u: string): u is VolumeUnit => (VOLUME as readonly string[]).includes(u)

/** The volume in ml a USDA household measure stands for, if it is a volume. */
export function modifierMl(modifier: string): number | undefined {
  if (/^cup\b/i.test(modifier)) return 236.588
  if (/^(tbsp|tablespoon)\b/i.test(modifier)) return 14.787
  if (/^tsp\b/i.test(modifier)) return 4.929
  if (/^fl oz\b/i.test(modifier)) return 29.574
  return undefined
}

/** A USDA household measure by its exact name, or by a unique prefix of it. */
export function findModifier(portions: Map<string, number>, wanted: string): [string, number] {
  const w = wanted.toLowerCase()
  const exact = [...portions].find(([m]) => m.toLowerCase() === w)
  if (exact) return exact
  const prefix = [...portions].filter(([m]) => m.toLowerCase().startsWith(w))
  if (prefix.length === 1 && prefix[0]) return prefix[0]
  throw new Error(
    `no unique USDA measure "${wanted}" (has: ${[...portions.keys()].join(' | ') || 'none'})`,
  )
}

export function resolvePortion(p: SpecPortion, row: SourceRow): Portion {
  if ('usda' in p) {
    let found: [string, number]
    try {
      found = findModifier(row.portions, p.usda)
    } catch (e) {
      // A spoon or katori can be sized from any volume measure the source gives (a cup, a tbsp).
      const anyVolume = [...row.portions].find(([m]) => modifierMl(m) !== undefined)
      if (!isVolume(p.u) || !anyVolume) throw e
      found = anyVolume
    }
    const [modifier, grams] = found
    if (isVolume(p.u)) {
      const ml = modifierMl(modifier)
      if (!ml)
        throw new Error(`${row.key}: "${modifier}" is not a volume, so it can't size a ${p.u}`)
      return toPortion({ u: p.u, d: grams / ml, ...(p.label ? { label: p.label } : {}) }, 0)
    }
    return toPortion({ u: p.u, g: grams, label: p.label ?? p.u }, 0)
  }
  if ('d' in p) return toPortion(p, 0)
  return toPortion(p, 0)
}

export interface Provenance {
  id: string
  src: string
  desc: string
  energyFrom: string
  water: number | null
  reference?: string
  fibreFrom?: string
  proxy?: string
  note?: string
}

const ANIMAL: Cls[] = ['dairy', 'egg', 'meat']

/** How a name or label says "raw": kaccha / kacchi / kacche, or raw. */
export const KACCHA = /\bkacc?h(a|i|e)\b|\braw\b/i

/** Portions of a cook-first food: its raw grams first, then only kaccha-labelled volumes. */
export function cookFirstPortions(spec: IngredientSpec, row: SourceRow): Portion[] {
  const cook = spec.cook
  if (!cook) return spec.portions.map((p) => resolvePortion(p, row))
  if (!KACCHA.test(spec.name)) throw new Error(`${spec.id}: a cook-first name must say kaccha`)
  if (!KACCHA.test(cook.label)) throw new Error(`${spec.id}: its gram portion must say kaccha`)
  const volumes = spec.portions.map((p) => {
    if (!isVolume(p.u))
      throw new Error(`${spec.id}: a cook-first food is logged by weight or volume`)
    const r = resolvePortion(p, row)
    const ml = p.u === 'tbsp' || p.u === 'tsp' ? '' : ` (${ML[p.u]} ml)`
    return { ...r, label: `1 ${p.u} kaccha / sukha${ml}` }
  })
  return [{ unit: 'g', grams: cook.g, label: cook.label }, ...volumes]
}

/** One ingredient spec + its source rows → a FoodItem and its provenance record. */
export function ingredientFrom(
  spec: IngredientSpec,
  rows: Map<string, SourceRow>,
): { food: FoodItem; prov: Provenance } {
  const row = rows.get(spec.src)
  if (!row) throw new Error(`${spec.id}: no source row ${spec.src}`)
  if (row.desc !== spec.desc)
    throw new Error(`${spec.id}: ${spec.src} is "${row.desc}", expected "${spec.desc}"`)
  if (row.reference !== undefined && NIN_REFERENCE.test(row.reference))
    throw new Error(`${spec.id}: ${spec.src} cites NIN (${row.reference}); not allowed`)
  let fibre = row.fibre
  if (spec.fibreFrom) {
    if (fibre !== undefined) throw new Error(`${spec.id}: has fibre; drop fibreFrom`)
    fibre = rows.get(spec.fibreFrom)?.fibre
    if (fibre === undefined) throw new Error(`${spec.id}: ${spec.fibreFrom} has no fibre either`)
  }
  if (fibre === undefined && ANIMAL.includes(spec.cls)) fibre = 0
  const { kcal, protein, fat } = row
  // An imputed fibre is part of USDA's carbohydrate-by-difference too, so it comes out of it.
  const carbs =
    spec.fibreFrom && row.carbsByDifference !== undefined && fibre !== undefined
      ? Math.max(0, row.carbsByDifference - fibre)
      : row.carbs
  if (kcal === undefined || protein === undefined || fat === undefined || carbs === undefined)
    throw new Error(`${spec.id}: ${spec.src} lacks energy or a macro`)
  if (fibre === undefined) throw new Error(`${spec.id}: ${spec.src} has no fibre; set fibreFrom`)
  const per100: Nutrients = roundNutrients({ kcal, protein, carbs, fat, fibre })
  const dataset = spec.src.split(':')[0]
  const ref = (key: string) => (key.startsWith('cofid:') ? key : `fdc:${key.split(':')[1] ?? ''}`)
  const food: FoodItem = {
    id: spec.id,
    name: spec.name,
    aliases: spec.aliases,
    kind: 'ingredient',
    state: spec.state ?? 'raw',
    tags: tagsFor(spec.cls, spec.vrat),
    per100,
    portions: cookFirstPortions(spec, row),
    source: spec.proxy ? 'proxy' : dataset === 'cofid' ? 'cofid' : 'usda',
    refs: [ref(spec.src), ...(spec.fibreFrom ? [ref(spec.fibreFrom)] : [])],
  }
  const prov: Provenance = {
    id: spec.id,
    src: spec.src,
    desc: row.desc,
    energyFrom: row.energyFrom ?? '',
    water: row.water ?? null,
  }
  if (row.reference !== undefined) prov.reference = row.reference
  if (spec.fibreFrom) prov.fibreFrom = spec.fibreFrom
  if (spec.proxy) prov.proxy = spec.proxy
  if (spec.note) prov.note = spec.note
  return { food, prov }
}

/** The raw → cooked pairs behind every YIELD factor in compose.ts. */
export const YIELD_PAIRS: Record<YieldName, [raw: string, cooked: string]> = {
  rice: ['sr:169756', 'sr:169757'],
  brownRice: ['sr:169703', 'sr:169704'],
  chickpea: ['sr:173756', 'sr:173757'],
  rajma: ['sr:173744', 'sr:175194'],
  moong: ['sr:174256', 'sr:174257'],
  lentil: ['sr:172420', 'sr:172421'],
  urad: ['sr:174259', 'sr:172427'],
  lobia: ['sr:173758', 'sr:173759'],
  moth: ['sr:172425', 'sr:172426'],
  soy: ['sr:174270', 'sr:174271'],
  pasta: ['sr:168927', 'sr:168928'],
  oats: ['sr:173904', 'sr:173905'],
  daliya: ['sr:170688', 'sr:170287'],
  millet: ['sr:169702', 'sr:168871'],
  potato: ['sr:170026', 'sr:170438'],
  chickenBreast: ['sr:171077', 'sr:171140'],
  chicken: ['sr:171052', 'sr:171451'],
  mutton: ['sr:175303', 'sr:175304'],
  egg: ['sr:171287', 'sr:173424'],
  roti: ['cofid:11-895', 'cofid:11-459'],
}

export interface YieldRecord {
  raw: string
  cooked: string
  waterRaw: number
  waterCooked: number
  factor: number
}

/** Solids balance: what is not water is conserved, so cooked ÷ raw = solids raw ÷ solids cooked. */
export function solidsYield(waterRaw: number, waterCooked: number): number {
  return (100 - waterRaw) / (100 - waterCooked)
}

export function yieldsFrom(rows: Map<string, SourceRow>): Record<string, YieldRecord> {
  const out: Record<string, YieldRecord> = {}
  for (const [name, [raw, cooked]] of Object.entries(YIELD_PAIRS)) {
    const wr = rows.get(raw)?.water
    const wc = rows.get(cooked)?.water
    if (wr === undefined || wc === undefined)
      throw new Error(`yield ${name}: no water for ${raw}/${cooked}`)
    out[name] = { raw, cooked, waterRaw: wr, waterCooked: wc, factor: solidsYield(wr, wc) }
  }
  return out
}

/** Writes generated JSON already formatted the way the repo's Prettier check expects. */
async function writeJson(file: string, text: string) {
  const path = join(DATA, file)
  const options = (await resolveConfig(path)) ?? {}
  writeFileSync(path, await format(text, { ...options, filepath: path }))
}

async function writeDishes(ingredients: FoodItem[]) {
  const foods = buildFoods(ingredients)
  await writeJson('foods.json', serialiseFoods(foods))
  const dishes = foods.filter((f) => f.kind === 'dish').length
  console.log(
    `foods.json: ${foods.length} foods (${ingredients.length} ingredients, ${dishes} dishes)`,
  )
}

if (process.argv[1]?.endsWith('build.ts')) {
  const arg = process.argv[2]
  if (arg === '--dishes') {
    await writeDishes(
      JSON.parse(readFileSync(join(DATA, 'ingredients.json'), 'utf8')) as FoodItem[],
    )
  } else if (arg) {
    const rows = loadSources(arg)
    const errors: string[] = []
    const built = INGREDIENTS.flatMap((s) => {
      try {
        return [ingredientFrom(s, rows)]
      } catch (e) {
        errors.push(`${s.id}: ${(e as Error).message}`)
        return []
      }
    })
    if (errors.length) throw new Error(`ingredient errors:\n${errors.join('\n')}`)
    const ids = new Set<string>()
    for (const { food } of built) {
      if (ids.has(food.id)) throw new Error(`duplicate ingredient id ${food.id}`)
      ids.add(food.id)
    }
    const yields = yieldsFrom(rows)
    const drift: string[] = []
    for (const [name, rec] of Object.entries(yields)) {
      const used = YIELD[name as YieldName]
      if (Math.abs(used - rec.factor) / rec.factor > 0.01)
        drift.push(`${name}: compose.ts has ${used}, data says ${rec.factor.toFixed(3)}`)
    }
    if (drift.length) throw new Error(`YIELD drift:\n${drift.join('\n')}`)
    await writeJson('ingredients.json', JSON.stringify(built.map((b) => b.food)))
    await writeJson('provenance.json', JSON.stringify(built.map((b) => b.prov)))
    await writeJson('yields.json', JSON.stringify(yields))
    console.log(`ingredients.json: ${built.length} ingredients; katori = ${ML.katori} ml`)
    await writeDishes(built.map((b) => b.food))
  } else {
    console.error('usage: node scripts/food/build.ts <source folder> | --dishes')
    process.exit(1)
  }
}

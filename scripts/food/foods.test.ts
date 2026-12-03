// @vitest-environment node
// The shipped food data (ADR-032): every food valid, honest about energy, traceable to a lawful
// source, and current with the recipes that produced it.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { ESTIMATE, YIELD, atwater, type Recipe } from '../../src/core/diet/compose.ts'
import type { DietTag, FoodItem, Nutrients, PortionUnit } from '../../src/core/diet/types.ts'
import { RECIPES } from '../../src/modules/diet/data/recipes.ts'
import { DATA, KACCHA, solidsYield, type Provenance, type YieldRecord } from './build.ts'
import { buildFoods } from './foods.ts'
import { INGREDIENTS } from './ingredients.ts'
import { NIN_REFERENCE } from './sources.ts'

const read = (file: string): unknown => JSON.parse(readFileSync(join(DATA, file), 'utf8'))
const FOODS = read('foods.json') as FoodItem[]
const INGREDIENT_ITEMS = read('ingredients.json') as FoodItem[]
const PROVENANCE = read('provenance.json') as Provenance[]
const YIELDS = read('yields.json') as Record<string, YieldRecord>
const byId = new Map(FOODS.map((f) => [f.id, f]))

const TAGS: DietTag[] = ['veg', 'egg', 'nonveg', 'vegan', 'jain', 'vrat']
const UNITS: PortionUnit[] = [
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
]
const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const

/** The stated energy tolerance: within ±15% of 4P + 4C + 9F + 2 fibre, or ±10 kcal per 100 g for
 * low-energy foods. Source energy uses food-specific Atwater factors (USDA SR) or UK factors
 * (CoFID), which legitimately differ from the general factors by a few percent, and most for
 * high-fibre spices and watery vegetables. */
function energyOk(n: Nutrients): boolean {
  const a = atwater(n)
  return Math.abs(n.kcal - a) <= Math.max(0.15 * a, 10)
}

function validNutrients(n: unknown): n is Nutrients {
  if (typeof n !== 'object' || n === null) return false
  const o = n as Record<string, unknown>
  return (
    Object.keys(o).length === NUTRIENT_KEYS.length &&
    NUTRIENT_KEYS.every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]) && o[k] >= 0)
  )
}

describe('every food is a valid FoodItem', () => {
  test.each(FOODS.map((f) => [f.id, f] as const))('%s', (_id, f) => {
    expect(Object.keys(f).sort()).toEqual(
      [
        'aliases',
        'id',
        'kind',
        'name',
        'per100',
        'portions',
        'refs',
        'source',
        'state',
        'tags',
        ...(f.oil ? ['oil'] : []),
      ].sort(),
    )
    expect(f.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(f.name.trim()).toBe(f.name)
    expect(f.name.length).toBeGreaterThan(1)
    expect(['ingredient', 'dish']).toContain(f.kind)
    expect(['raw', 'cooked']).toContain(f.state)
    expect(['usda', 'cofid', 'ghar', 'proxy']).toContain(f.source) // 'packet' is the person's own
    expect(validNutrients(f.per100)).toBe(true)
    expect(energyOk(f.per100)).toBe(true)
    expect(f.per100.kcal).toBeLessThanOrEqual(900)
    // Physically possible: the macros fit in 100 g (rounding allowed), so no recipe boils off
    // more water than it had.
    expect(f.per100.protein + f.per100.carbs + f.per100.fat + f.per100.fibre).toBeLessThanOrEqual(
      100.5,
    )
    if (f.oil) {
      expect(validNutrients(f.oil.low) && validNutrients(f.oil.high)).toBe(true)
      expect(energyOk(f.oil.low) && energyOk(f.oil.high)).toBe(true)
      expect(f.oil.low.kcal).toBeLessThanOrEqual(f.per100.kcal)
      expect(f.oil.high.kcal).toBeGreaterThanOrEqual(f.per100.kcal)
      expect(f.oil.low.fat).toBeLessThan(f.oil.high.fat)
    }
    // Portions: present, first is the default, every one a real unit with whole positive grams.
    expect(f.portions.length).toBeGreaterThan(0)
    for (const p of f.portions) {
      expect(UNITS).toContain(p.unit)
      expect(Number.isInteger(p.grams) && p.grams > 0).toBe(true)
      expect(p.label.length).toBeGreaterThan(0)
    }
    // Diet tags: known, unique, in canonical order, and consistent with each other.
    expect(f.tags.filter((t) => TAGS.includes(t))).toEqual(TAGS.filter((t) => f.tags.includes(t)))
    for (const strict of ['vegan', 'jain', 'vrat'] as const)
      if (f.tags.includes(strict)) expect(f.tags).toContain('veg')
    if (f.tags.includes('veg')) expect(f.tags).toEqual(expect.arrayContaining(['egg', 'nonveg']))
    if (f.tags.includes('egg')) expect(f.tags).toContain('nonveg')
    expect(f.tags).toContain('nonveg') // a non-veg eater can eat anything here
    // Search aliases: lowercase, trimmed, unique.
    expect(f.aliases.length).toBeGreaterThanOrEqual(3)
    for (const a of f.aliases) expect(a).toBe(a.trim().toLowerCase())
    expect(new Set(f.aliases).size).toBe(f.aliases.length)
    expect(f.refs.length).toBeGreaterThan(0)
  })
})

describe('the list as a whole', () => {
  test('ids are unique; about 150–200 ingredients and at least 250 dishes', () => {
    expect(byId.size).toBe(FOODS.length)
    const sourced = FOODS.filter((f) => f.kind === 'ingredient' && !f.refs[0]?.startsWith('ghar:'))
    expect(sourced.length).toBeGreaterThanOrEqual(150)
    expect(sourced.length).toBeLessThanOrEqual(200)
    expect(FOODS.filter((f) => f.kind === 'dish').length).toBeGreaterThanOrEqual(250)
  })

  test('foods.json is current: rebuilding from ingredients.json and the recipes gives it back', () => {
    expect(buildFoods(INGREDIENT_ITEMS)).toEqual(FOODS)
  })

  test('thali combos use whole pieces of the breads they are built from', () => {
    for (const r of RECIPES)
      for (const l of r.lines) {
        const part = byId.get(l.id)
        const piece = part?.kind === 'dish' ? part.portions[0] : undefined
        if (!piece || !['piece', 'roti'].includes(piece.unit)) continue
        const count = l.g / piece.grams
        expect(Math.abs(count - Math.round(count)), `${r.id}: ${l.g} g of ${l.id}`).toBeLessThan(
          0.03,
        )
      }
  })

  test('the Hinglish alias table covers the words people actually type', () => {
    const find = (alias: string) => FOODS.filter((f) => f.aliases.includes(alias)).map((f) => f.id)
    for (const [alias, id] of [
      ['amlet', 'omelette'],
      ['panner', 'paneer'],
      ['chapathi', 'phulka'],
      ['rajmah', 'rajma-curry'],
      ['daal', 'dal-tadka'],
      ['chawal', 'chawal-paka'],
      ['anda', 'egg'],
      ['dahi', 'dahi'],
      ['bhaat', 'chawal-paka'],
      ['doi', 'dahi'],
      ['pappu', 'dal-tadka'],
      ['rotli', 'phulka'],
      ['majjige', 'chaach'],
      ['golgappa', 'pani-puri'],
      ['chilla', 'besan-chilla'],
      ['khichri', 'khichdi'],
      ['ghiya', 'lauki'],
      ['pakoda', 'onion-pakora'],
      ['parantha', 'paratha'],
      ['rava', 'suji'],
    ] as const)
      expect(find(alias), alias).toContain(id)
    const total = FOODS.reduce((s, f) => s + f.aliases.length, 0)
    expect(total).toBeGreaterThan(2000)
  })
})

describe('source integrity', () => {
  const ingredients = FOODS.filter((f) => f.kind === 'ingredient')

  test('every sourced ingredient cites a USDA FDC id or a CoFID code, with provenance', () => {
    const prov = new Map(PROVENANCE.map((p) => [p.id, p]))
    for (const f of INGREDIENT_ITEMS) {
      expect(f.refs[0], f.id).toMatch(/^(fdc:\d+|cofid:\d{2}-\d{3,4})$/)
      for (const r of f.refs) expect(r).toMatch(/^(fdc:\d+|cofid:\d{2}-\d{3,4})$/)
      const p = prov.get(f.id)
      expect(p, f.id).toBeDefined()
      if (!p) continue
      expect(p.desc.length).toBeGreaterThan(0)
      expect(f.source).toBe(p.proxy ? 'proxy' : p.src.startsWith('cofid:') ? 'cofid' : 'usda')
      expect(f.refs[0]).toBe(p.src.startsWith('cofid:') ? p.src : `fdc:${p.src.split(':')[1]}`)
    }
    expect(PROVENANCE.length).toBe(INGREDIENT_ITEMS.length)
  })

  test('no IFCT, INDB or NIN-derived value: CoFID rows citing NIN are absent', () => {
    for (const p of PROVENANCE) {
      expect(p.reference ?? '', p.id).not.toMatch(NIN_REFERENCE)
      expect(JSON.stringify(p)).not.toMatch(/IFCT|INDB|Indian Nutrient Databank/i)
    }
    // Nothing in the generated data names a forbidden dataset as a source.
    for (const file of readdirSync(DATA).filter((f) => f.endsWith('.json')))
      expect(readFileSync(join(DATA, file), 'utf8'), file).not.toMatch(
        /\b(IFCT|INDB)\b|ifct2017|Indian-Nutrient-Databank|Nutritive Value of Indian/i,
      )
  })

  test('composed staples and dishes cite our own recipe', () => {
    const sourced = new Set(INGREDIENT_ITEMS.map((f) => f.id))
    for (const f of FOODS.filter((x) => !sourced.has(x.id)))
      expect(f.refs).toEqual([`ghar:${f.id}`])
    for (const f of ingredients.filter((x) => x.refs[0]?.startsWith('ghar:')))
      expect(['ghar', 'proxy']).toContain(f.source)
  })

  test('every proxy says why, in the build spec or the recipe', () => {
    for (const s of INGREDIENTS) if (s.proxy) expect(s.proxy.length).toBeGreaterThan(20)
    for (const r of RECIPES) expect(r.note.length, r.id).toBeGreaterThan(15)
  })

  test('the build spec and the generated ingredients agree', () => {
    expect(INGREDIENT_ITEMS.map((f) => f.id)).toEqual(INGREDIENTS.map((s) => s.id))
  })
})

describe('yields are documented', () => {
  test('every YIELD factor matches its USDA/CoFID raw → cooked pair by solids balance', () => {
    expect(Object.keys(YIELDS).sort()).toEqual(Object.keys(YIELD).sort())
    for (const [name, rec] of Object.entries(YIELDS)) {
      expect(rec.factor).toBeCloseTo(solidsYield(rec.waterRaw, rec.waterCooked), 6)
      const used = YIELD[name as keyof typeof YIELD]
      expect(Math.abs(used - rec.factor) / rec.factor, name).toBeLessThan(0.01)
    }
  })

  test('no recipe uses an undocumented yield factor', () => {
    const allowed = new Set<number>([...Object.values(YIELD), ...Object.values(ESTIMATE)])
    for (const r of RECIPES)
      for (const l of r.lines)
        if (l.y !== undefined) expect(allowed, `${r.id}/${l.id}`).toContain(l.y)
  })
})

describe('the raw rule: a cook-first food is never logged by a cooked unit', () => {
  const cookFirst = INGREDIENTS.filter((s) => s.cook).map((s) => s.id)
  const cookFirstFoods = FOODS.filter((f) => cookFirst.includes(f.id))

  test('every grain, flour, dal, pulse, raw meat and fish is cook-first', () => {
    // Anything a recipe boils to more than its raw weight is cooked before it is eaten.
    for (const r of RECIPES)
      for (const l of r.lines)
        if (l.y !== undefined && l.y > 1 && byId.get(l.id)?.kind === 'ingredient')
          expect(cookFirst, `${r.id} boils ${l.id}`).toContain(l.id)
    for (const s of INGREDIENTS)
      if (s.cls === 'meat' && (s.state ?? 'raw') === 'raw') expect(cookFirst).toContain(s.id)
    for (const id of [
      'atta',
      'maida',
      'besan',
      'suji',
      'chawal',
      'poha',
      'toor-dal',
      'moong-dal',
      'masoor-dal',
      'urad-dal',
      'chana-dal',
      'rajma',
      'kabuli-chana',
      'kala-chana',
      'soya-chunks',
      'oats',
      'daliya',
      'sabudana',
      'chicken',
      'chicken-breast',
      'mutton',
      'prawns',
    ])
      expect(cookFirst).toContain(id)
    expect(cookFirstFoods.every((f) => f.state === 'raw' && f.kind === 'ingredient')).toBe(true)
  })

  test('its default portion is a small raw weight in grams, labelled kaccha', () => {
    for (const f of cookFirstFoods) {
      const first = f.portions[0]
      expect(first?.unit, f.id).toBe('g')
      expect(first?.grams ?? 0, f.id).toBeLessThanOrEqual(100)
      expect(first?.label, f.id).toMatch(KACCHA)
      // A default portion of a dry staple is a meal's worth, never about three cooked katoris.
      expect(((first?.grams ?? 0) * f.per100.kcal) / 100, f.id).toBeLessThan(200)
    }
  })

  test('its name says kaccha, and so does every katori or spoon it keeps', () => {
    for (const f of cookFirstFoods) {
      expect(f.name, f.id).toMatch(KACCHA)
      for (const p of f.portions) {
        expect(p.label, `${f.id}: ${p.label}`).toMatch(KACCHA)
        expect(['g', 'katori', 'tbsp'], f.id).toContain(p.unit)
      }
    }
  })

  test('the everyday words lead to the cooked dish, never to a raw item', () => {
    const resolve = (alias: string) => FOODS.filter((f) => f.aliases.includes(alias))
    for (const word of [
      'dal',
      'daal',
      'chawal',
      'rice',
      'rajma',
      'chana',
      'chole',
      'aata',
      'atta',
      'chicken',
      'mutton',
      'fish',
      'machli',
      'poha',
      'oats',
      'daliya',
      'sabudana',
      'soya chunks',
      'moong dal',
      'toor dal',
      'masoor dal',
      'chana dal',
      'kala chana',
    ])
      for (const f of resolve(word)) expect(f.state, `"${word}" -> ${f.id}`).toBe('cooked')
    for (const [word, id] of [
      ['dal', 'dal-tadka'],
      ['chawal', 'chawal-paka'],
      ['rajma', 'rajma-curry'],
      ['chana', 'chole'],
      ['chicken', 'chicken-curry'],
    ] as const)
      expect(resolve(word).map((f) => f.id)).toContain(id)
  })

  test('a cook-first item shares no alias with any other food', () => {
    const others = new Set(FOODS.filter((f) => !cookFirst.includes(f.id)).flatMap((f) => f.aliases))
    for (const f of cookFirstFoods)
      for (const a of f.aliases) expect(others.has(a), `${f.id}: "${a}"`).toBe(false)
  })
})

describe('diet patterns are honest', () => {
  const recipe = (id: string): Recipe => {
    const r = RECIPES.find((x) => x.id === id)
    if (!r) throw new Error(id)
    return r
  }
  const ROOT = [
    'onion',
    'garlic',
    'ginger',
    'potato',
    'carrot',
    'beetroot',
    'mooli',
    'arbi',
    'sweet-potato',
  ]

  test('a Jain dish has no root vegetable, onion or garlic in it, all the way down', () => {
    const ingredientsOf = (id: string): string[] => {
      const r = RECIPES.find((x) => x.id === id)
      if (!r) return [id]
      return [...r.lines.map((l) => l.id), ...(r.fat ? [r.fat.id] : [])].flatMap(ingredientsOf)
    }
    const jain = FOODS.filter((f) => f.kind === 'dish' && f.tags.includes('jain'))
    expect(jain.length).toBeGreaterThan(40)
    for (const f of jain)
      for (const i of ingredientsOf(f.id)) expect(ROOT, `${f.id} has ${i}`).not.toContain(i)
    // Every dish named Jain really is.
    for (const f of FOODS.filter((x) => /jain/i.test(x.name)))
      expect(f.tags, f.id).toContain('jain')
  })

  test('vrat dishes use vrat ingredients only (no grains, pulses, onion or garlic)', () => {
    const vrat = FOODS.filter((f) => f.kind === 'dish' && f.tags.includes('vrat')).map((f) => f.id)
    for (const id of [
      'sabudana-khichdi',
      'kuttu-puri',
      'samak-khichdi',
      'roasted-makhana',
      'vrat-aloo',
    ])
      expect(vrat).toContain(id)
    for (const id of vrat)
      for (const l of recipe(id).lines)
        expect([
          'chawal',
          'atta',
          'maida',
          'besan',
          'onion',
          'garlic',
          'toor-dal',
          'suji',
        ]).not.toContain(l.id)
  })

  test('meat, fish and egg dishes never claim veg; paneer never claims vegan', () => {
    for (const id of ['chicken-curry', 'fish-curry', 'mutton-curry', 'prawn-masala'])
      expect(byId.get(id)?.tags).toEqual(['nonveg'])
    for (const id of ['omelette', 'anda-bhurji', 'egg-curry', 'boiled-egg'])
      expect(byId.get(id)?.tags).toEqual(['egg', 'nonveg'])
    expect(byId.get('palak-paneer')?.tags).not.toContain('vegan')
    expect(byId.get('dal-fry')?.tags).toContain('vegan')
  })
})

describe('spot checks against R1 and the sources', () => {
  const food = (id: string) => {
    const f = byId.get(id)
    if (!f) throw new Error(id)
    return f
  }
  const portion = (id: string, i = 0) => {
    const f = food(id)
    const p = f.portions[i]
    if (!p) throw new Error(id)
    return { kcal: (f.per100.kcal * p.grams) / 100, protein: (f.per100.protein * p.grams) / 100 }
  }

  test('paneer is CoFID’s analysed paneer: ≈26 g protein, ≈1 g carbohydrate', () => {
    expect(food('paneer').per100).toMatchObject({ protein: 26, carbs: 0.9, fat: 24.5, kcal: 328 })
    expect(food('paneer').refs).toEqual(['cofid:12-495'])
  })

  test('rice: 365 kcal raw → 130 kcal cooked (×2.80), a katori ≈134 g ≈175 kcal', () => {
    expect(food('chawal').per100.kcal).toBe(365)
    expect(food('chawal-paka').per100.kcal).toBe(130)
    expect(food('chawal-paka').portions[0]?.grams).toBe(134)
    expect(portion('chawal-paka').kcal).toBeGreaterThan(165)
    expect(portion('chawal-paka').kcal).toBeLessThan(185)
  })

  test('a phulka matches CoFID "Chapatis, made without fat" (202 kcal/100 g)', () => {
    expect(Math.abs(food('phulka').per100.kcal - 202)).toBeLessThanOrEqual(10)
    expect(food('phulka').portions[0]).toMatchObject({ unit: 'roti', grams: 49 })
    expect(food('phulka').portions.map((p) => p.grams)).toEqual([49, 33, 66])
  })

  test('boiled egg is close to CoFID’s analysed boiled egg (143 kcal, 14.1 g protein)', () => {
    expect(Math.abs(food('boiled-egg').per100.kcal - 143) / 143).toBeLessThan(0.12)
    expect(Math.abs(food('boiled-egg').per100.protein - 14.1) / 14.1).toBeLessThan(0.12)
  })

  test('a katori of dal is ≈25–35 g raw dal: 5–10 g protein, oil range from the tadka', () => {
    const p = portion('dal-tadka')
    expect(p.protein).toBeGreaterThanOrEqual(5)
    expect(p.protein).toBeLessThanOrEqual(10)
    const dal = food('dal-tadka')
    expect((dal.oil?.high.kcal ?? 0) - (dal.oil?.low.kcal ?? 0)).toBeGreaterThan(10)
  })

  test('fried food carries absorbed oil, not the kadhai: a samosa is ≈250–320 kcal', () => {
    const s = portion('samosa')
    expect(s.kcal).toBeGreaterThan(230)
    expect(s.kcal).toBeLessThan(320)
    const samosa = recipe('samosa')
    expect(samosa.fat?.normal).toBeLessThanOrEqual(15)
    // No recipe pours in more than 100 g of absorbed oil per portion (the INDB cutlet error).
    for (const r of RECIPES) if (r.fat) expect(r.fat.high, r.id).toBeLessThanOrEqual(200)
  })

  test('whey is a generic proxy scoop with a typical label range of 20–27 g protein', () => {
    expect(food('whey-powder').source).toBe('proxy')
    const scoop = food('whey-powder').portions[0]
    expect(scoop).toMatchObject({ unit: 'scoop', grams: 30 })
    const p = (food('whey-powder').per100.protein * 30) / 100
    expect(p).toBeGreaterThanOrEqual(20)
    expect(p).toBeLessThanOrEqual(27)
  })

  test('the household standards: katori 200 ml, glass 250 ml, a medium roti from 30 g atta', () => {
    expect(food('dal-tadka').portions[0]?.label).toBe('1 katori (200 ml)')
    expect(food('chaach').portions[0]?.label).toBe('1 glass (250 ml)')
    expect(food('phulka').portions[0]?.label).toBe('1 roti (30 g atta)')
  })

  test('ghee and oil: CoFID ghee ≈878 kcal; 1 tsp oil ≈ 40 kcal', () => {
    expect(food('ghee').per100.kcal).toBe(878)
    const tsp = food('oil').portions.find((p) => p.unit === 'tsp')
    expect(tsp?.grams).toBeGreaterThanOrEqual(4)
    expect(((tsp?.grams ?? 0) * food('oil').per100.kcal) / 100).toBeLessThan(50)
  })

  test('unenriched, unfortified rows only', () => {
    for (const p of PROVENANCE) {
      expect(p.desc, p.id).not.toMatch(/\benriched\b/i)
      expect(p.desc, p.id).not.toMatch(/with added vitamin|fortified with/i)
    }
  })

  function recipe(id: string): Recipe {
    const r = RECIPES.find((x) => x.id === id)
    if (!r) throw new Error(id)
    return r
  }
})

import { describe, expect, test } from 'vitest'
import {
  ESTIMATE,
  ML,
  ROTI_ATTA,
  YIELD,
  atwater,
  batchNutrients,
  calibrate,
  compose,
  cookedWeight,
  dishTags,
  nutrientsFor,
  per100At,
  portionGrams,
  rotiGrams,
  roundNutrients,
  toPortion,
  type Recipe,
} from './compose.ts'
import type { FoodItem, Nutrients } from './types.ts'

const n = (
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  fibre: number,
): Nutrients => ({
  kcal,
  protein,
  carbs,
  fat,
  fibre,
})

function food(id: string, per100: Nutrients, tags: FoodItem['tags']): FoodItem {
  return {
    id,
    name: id,
    aliases: [],
    kind: 'ingredient',
    state: 'raw',
    tags,
    per100,
    portions: [{ unit: 'g', grams: 100, label: '100 g' }],
    source: 'usda',
    refs: [`fdc:${id}`],
  }
}

const ALL: FoodItem['tags'] = ['veg', 'egg', 'nonveg', 'vegan', 'jain', 'vrat']
const FOODS: Record<string, FoodItem> = {
  rice: food('rice', n(365, 7.1, 78.7, 0.7, 1.3), ['veg', 'egg', 'nonveg', 'vegan', 'jain']),
  dal: food('dal', n(324, 21.8, 58.6, 1.9, 10.8), ['veg', 'egg', 'nonveg', 'vegan', 'jain']),
  onion: food('onion', n(40, 1.1, 7.6, 0.1, 1.7), ['veg', 'egg', 'nonveg', 'vegan']),
  ghee: food('ghee', n(878, 0.1, 0, 97.6, 0), ['veg', 'egg', 'nonveg', 'jain', 'vrat']),
  oil: food('oil', n(884, 0, 0, 100, 0), ['veg', 'egg', 'nonveg', 'vegan', 'jain']),
  egg: food('egg', n(148, 12.4, 1, 10, 0), ['egg', 'nonveg']),
  salt: food('salt', n(0, 0, 0, 0, 0), ALL),
}
const lookup = (id: string) => FOODS[id]

describe('cooked weight', () => {
  test('a boiled line takes its yield: 100 g rice → 280 g cooked rice', () => {
    expect(cookedWeight({ ...base(), lines: [{ id: 'rice', g: 100, y: YIELD.rice }] }, 0)).toBe(280)
  })

  test('water and steam: (raw + water) × (1 − evap), then fat and salt are added whole', () => {
    const r: Recipe = {
      ...base(),
      lines: [
        { id: 'dal', g: 80 },
        { id: 'onion', g: 20 },
      ],
      water: 400,
      evap: 0.1,
      salt: 5,
      fat: { id: 'ghee', low: 4, normal: 8, high: 16 },
    }
    expect(cookedWeight(r, 8)).toBeCloseTo(500 * 0.9 + 8 + 5)
    // More tadka makes the pot heavier by exactly the extra fat.
    expect(cookedWeight(r, 16) - cookedWeight(r, 8)).toBeCloseTo(8)
  })

  test('a measured batch weight overrides the calculation and still moves with the oil', () => {
    const r: Recipe = { ...base(), cooked: 340, fat: { id: 'oil', low: 30, normal: 40, high: 50 } }
    expect(cookedWeight(r, 40)).toBe(340)
    expect(cookedWeight(r, 30)).toBe(330)
    expect(cookedWeight(r, 50)).toBe(350)
  })
})

describe('per 100 g', () => {
  test('nutrients are conserved through cooking: only the water changes', () => {
    const r: Recipe = { ...base(), lines: [{ id: 'rice', g: 100, y: YIELD.rice }] }
    const p = per100At(r, lookup, 0)
    expect(p.kcal).toBeCloseTo(365 / 2.8)
    expect(p.protein).toBeCloseTo(7.1 / 2.8)
    // The batch holds exactly what went in.
    expect(batchNutrients(r, lookup, 0).kcal).toBeCloseTo(365)
  })

  test('the oil line moves energy and fat, and the range brackets the normal level', () => {
    const r: Recipe = {
      ...base(),
      lines: [{ id: 'dal', g: 80 }],
      water: 400,
      evap: 0.1,
      fat: { id: 'ghee', low: 4, normal: 8, high: 16 },
    }
    const dish = compose(r, lookup)
    expect(dish.oil).toBeDefined()
    const { low, high } = dish.oil ?? { low: dish.per100, high: dish.per100 }
    expect(low.kcal).toBeLessThan(dish.per100.kcal)
    expect(high.kcal).toBeGreaterThan(dish.per100.kcal)
    expect(low.fat).toBeLessThan(dish.per100.fat)
    expect(high.fat).toBeGreaterThan(dish.per100.fat)
    // Exactly: normal = (80 g dal + 8 g ghee) ÷ cooked weight.
    const cooked = 480 * 0.9 + 8
    expect(dish.per100.kcal).toBe(Math.round(((324 * 80) / 100 + (878 * 8) / 100) * (100 / cooked)))
    // Fat-free protein is diluted a little by the extra ghee's weight, never raised.
    expect(high.protein).toBeLessThanOrEqual(low.protein)
  })

  test('a dish with no oil range (or a flat one) carries no oil field', () => {
    const r: Recipe = { ...base(), lines: [{ id: 'rice', g: 100, y: YIELD.rice }] }
    expect(compose(r, lookup).oil).toBeUndefined()
    const flat: Recipe = { ...r, fat: { id: 'ghee', low: 5, normal: 5, high: 5 } }
    expect(compose(flat, lookup).oil).toBeUndefined()
  })

  test('Atwater check: 4 protein, 4 available carbs, 9 fat, 2 fibre', () => {
    expect(atwater(n(0, 10, 10, 10, 10))).toBe(40 + 40 + 90 + 20)
  })

  test('rounding: kcal whole, macros to 0.1 g, never below zero', () => {
    expect(roundNutrients(n(130.46, 2.449, 28.15, -0.01, 0.04))).toEqual(n(130, 2.4, 28.2, 0, 0))
  })
})

describe('portions', () => {
  test('a katori is 200 ml × the food’s density; a glass 250 ml; spoons 15 and 5 ml', () => {
    expect(ML.katori).toBe(200)
    expect(ML.glass).toBe(250)
    expect(ML.tbsp).toBe(15)
    expect(ML.tsp).toBe(5)
    expect(portionGrams({ u: 'katori', d: 0.67 }, 0)).toBeCloseTo(134)
    expect(portionGrams({ u: 'glass', d: 1.03 }, 0)).toBeCloseTo(257.5)
    expect(portionGrams({ u: 'tsp', d: 0.9 }, 0)).toBeCloseTo(4.5)
  })

  test('a share of the batch, and a fixed weight', () => {
    expect(portionGrams({ u: 'piece', of: 4, label: '1 puri' }, 92)).toBe(23)
    expect(portionGrams({ u: 'plate', g: 180, label: '1 plate' }, 999)).toBe(180)
  })

  test('labels: volumes get the standard label unless one is given; grams are whole', () => {
    expect(toPortion({ u: 'katori', d: 1 }, 0)).toEqual({
      unit: 'katori',
      grams: 200,
      label: '1 katori (200 ml)',
    })
    expect(toPortion({ u: 'katori', d: 0.6, label: '1 katori cubes' }, 0).label).toBe(
      '1 katori cubes',
    )
    expect(toPortion({ u: 'piece', of: 3, label: '1 vada' }, 100).grams).toBe(33)
    expect(() => toPortion({ u: 'piece', g: 0.2, label: 'crumb' }, 0)).toThrow(/no weight/)
  })

  test('roti by atta: 20 / 30 / 40 g, ×1.64 cooked (CoFID chapati moisture balance)', () => {
    expect(ROTI_ATTA).toEqual({ chhoti: 20, medium: 30, badi: 40 })
    expect(rotiGrams(30)).toBeCloseTo(49.2)
    expect(rotiGrams(30, 3)).toBeCloseTo(52.2)
    // Solids balance on CoFID 11-895 (11.2% water) → 11-459 (45.8% water).
    expect(YIELD.roti).toBeCloseTo((100 - 11.2) / (100 - 45.8), 2)
  })

  test('"Meri katori, meri roti": portions scale with the person’s own sizes', () => {
    const katori = { unit: 'katori' as const, grams: 200, label: '1 katori (200 ml)' }
    expect(calibrate(katori, { katoriMl: 150 })).toEqual({
      unit: 'katori',
      grams: 150,
      label: '1 katori (150 ml)',
    })
    const roti = { unit: 'roti' as const, grams: 49, label: '1 roti (30 g atta)' }
    expect(calibrate(roti, { rotiAttaG: 40 })).toEqual({
      unit: 'roti',
      grams: 65,
      label: '1 roti (40 g atta)',
    })
    const glass = { unit: 'glass' as const, grams: 258, label: '1 glass' }
    expect(calibrate(glass, { katoriMl: 150, rotiAttaG: 40 })).toBe(glass)
    expect(calibrate(katori, {})).toBe(katori)
    expect(calibrate(katori, { katoriMl: 0 })).toBe(katori)
    expect(calibrate(roti, { rotiAttaG: -1 })).toBe(roti)
  })

  test('a logged portion snapshots its nutrients', () => {
    expect(nutrientsFor(n(130, 2.7, 28, 0.3, 0.4), 150)).toEqual(
      n(195, 2.7 * 1.5, 28 * 1.5, 0.3 * 1.5, 0.4 * 1.5),
    )
  })
})

describe('diet tags', () => {
  test('a dish fits a pattern only if every ingredient does', () => {
    const t = dishTags([FOODS.dal, FOODS.ghee].filter((f): f is FoodItem => !!f))
    expect(t).toEqual(['veg', 'egg', 'nonveg', 'jain'])
    const withOnion = dishTags(
      [FOODS.dal, FOODS.onion, FOODS.oil].filter((f): f is FoodItem => !!f),
    )
    expect(withOnion).not.toContain('jain')
    expect(withOnion).toContain('vegan')
    const withEgg = dishTags([FOODS.rice, FOODS.egg].filter((f): f is FoodItem => !!f))
    expect(withEgg).toEqual(['egg', 'nonveg'])
  })

  test('custom can remove a pattern the ingredients would allow', () => {
    expect(
      dishTags(
        [FOODS.salt].filter((f): f is FoodItem => !!f),
        ['vrat'],
      ),
    ).not.toContain('vrat')
  })
})

describe('compose', () => {
  test('builds a FoodItem: id, cooked state, ghar source and recipe ref', () => {
    const dish = compose(
      {
        ...base(),
        id: 'ubla-chawal',
        name: 'Ubla chawal',
        aliases: ['chawal'],
        lines: [{ id: 'rice', g: 100, y: YIELD.rice }],
        portions: [{ u: 'katori', d: 0.67 }],
      },
      lookup,
    )
    expect(dish).toMatchObject({
      id: 'ubla-chawal',
      kind: 'dish',
      state: 'cooked',
      source: 'ghar',
      refs: ['ghar:ubla-chawal'],
      portions: [{ unit: 'katori', grams: 134, label: '1 katori (200 ml)' }],
    })
    expect(dish.per100.kcal).toBe(130)
  })

  test('kind, state, source and tags can be set by the recipe', () => {
    const dish = compose(
      {
        ...base(),
        lines: [{ id: 'rice', g: 50 }],
        kind: 'ingredient',
        state: 'raw',
        source: 'proxy',
        notTags: ['jain'],
      },
      lookup,
    )
    expect(dish.kind).toBe('ingredient')
    expect(dish.state).toBe('raw')
    expect(dish.source).toBe('proxy')
    expect(dish.tags).not.toContain('jain')
  })

  test('refuses recipes that cannot be honest', () => {
    expect(() => compose({ ...base(), lines: [] }, lookup)).toThrow(/no ingredients/)
    expect(() => compose({ ...base(), lines: [{ id: 'nope', g: 10 }] }, lookup)).toThrow(/unknown/)
    expect(() => compose({ ...base(), lines: [{ id: 'rice', g: 0 }] }, lookup)).toThrow(/positive/)
    expect(() => compose({ ...base(), lines: [{ id: 'rice', g: 10, y: 0 }] }, lookup)).toThrow(
      /positive/,
    )
    expect(() => compose({ ...base(), evap: 0.95 }, lookup)).toThrow(/evap/)
    expect(() => compose({ ...base(), evap: -0.1 }, lookup)).toThrow(/evap/)
    expect(() =>
      compose({ ...base(), fat: { id: 'oil', low: 10, normal: 5, high: 20 } }, lookup),
    ).toThrow(/low ≤ normal ≤ high/)
    expect(() =>
      compose({ ...base(), fat: { id: 'nope', low: 1, normal: 2, high: 3 } }, lookup),
    ).toThrow(/unknown/)
    expect(() => per100At({ ...base(), cooked: 0 }, lookup, 0)).toThrow(/positive/)
  })
})

describe('yield factors are documented and sane', () => {
  test('every factor is a positive ratio', () => {
    for (const v of [...Object.values(YIELD), ...Object.values(ESTIMATE)]) {
      expect(v).toBeGreaterThan(0.3)
      expect(v).toBeLessThan(7)
    }
  })

  test('R1 §6.3 drained-boil yields hold', () => {
    expect(YIELD.rice).toBe(2.8)
    expect(YIELD.chickpea).toBe(2.32)
    expect(YIELD.moong).toBe(3.33)
    expect(YIELD.lentil).toBe(3.02)
    expect(YIELD.rajma).toBe(2.67)
    expect(YIELD.brownRice).toBe(2.97)
  })
})

function base(): Recipe {
  return {
    id: 't',
    name: 'T',
    aliases: [],
    lines: [{ id: 'rice', g: 100 }],
    portions: [{ u: 'g', g: 100, label: '100 g' }],
    note: 'test',
  }
}

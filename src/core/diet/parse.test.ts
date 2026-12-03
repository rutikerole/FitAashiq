import { describe, expect, test } from 'vitest'
import { DIET_FOODS, FOOD } from '../test/dietFoods.ts'
import {
  approx,
  oilRange,
  parseText,
  per100At,
  portionGrams,
  proteinOnlySnapshot,
  resolveItems,
  snapshotOf,
  unitOf,
} from './parse.ts'
import { buildIndex, editDistance, sourcesOf } from './search.ts'

const index = buildIndex(sourcesOf(DIET_FOODS))
const parse = (t: string) => parseText(t).map((i) => [i.qty, i.unit, i.name])
const resolve = (t: string) =>
  resolveItems(parseText(t), index).map((r) => [
    r.qty,
    r.unit,
    r.hits[0]?.food.id ?? null,
    r.confident,
  ])

describe('parseText: Hinglish quantities and units', () => {
  test.each([
    [
      'do roti dedh katori dal',
      [
        [2, 'roti', 'roti'],
        [1.5, 'katori', 'dal'],
      ],
    ],
    ['2 anda', [[2, null, 'anda']]],
    ['ek glass doodh', [[1, 'glass', 'doodh']]],
    ['aadha plate poha', [[0.5, 'plate', 'poha']]],
    ['half plate poha', [[0.5, 'plate', 'poha']]],
    ['teen roti', [[3, 'roti', 'roti']]],
    ['char idli', [[4, null, 'idli']]],
    ['chaar anda', [[4, null, 'anda']]],
    ['paanch makhana', [[5, null, 'makhana']]],
    ['dhai katori chawal', [[2.5, 'katori', 'chawal']]],
    ['sawa katori dal', [[1.25, 'katori', 'dal']]],
    ['paune katori dahi', [[0.75, 'katori', 'dahi']]],
    ['sawa do roti', [[2.25, 'roti', 'roti']]],
    ['paune do glass doodh', [[1.75, 'glass', 'doodh']]],
    ['saade teen roti', [[3.5, 'roti', 'roti']]],
    ['ek-do roti', [[1.5, 'roti', 'roti']]],
    ['do teen roti', [[2.5, 'roti', 'roti']]],
    ['200g paneer', [[200, 'g', 'paneer']]],
    ['250 ml doodh', [[250, 'ml', 'doodh']]],
    ['1/2 katori dal', [[0.5, 'katori', 'dal']]],
    ['½ katori dal', [[0.5, 'katori', 'dal']]],
    ['dal', [[1, null, 'dal']]],
    ['ek katori dhai', [[1, 'katori', 'dhai']]],
    [
      '2 roti, dal aur sabzi',
      [
        [2, 'roti', 'roti'],
        [1, null, 'dal'],
        [1, null, 'sabzi'],
      ],
    ],
    [
      'roti + dal with dahi',
      [
        [1, 'roti', 'roti'],
        [1, null, 'dal'],
        [1, null, 'dahi'],
      ],
    ],
    [
      'chawal ke saath rajma',
      [
        [1, null, 'chawal'],
        [1, null, 'rajma'],
      ],
    ],
    ['2 rotis', [[2, 'roti', 'rotis']]],
    ['ek scoop whey', [[1, 'scoop', 'whey']]],
    ['do mutthi chana', [[2, 'handful', 'chana']]],
    ['ek chammach ghee', [[1, 'tbsp', 'ghee']]],
    ['', []],
    ['2', []],
  ])('"%s"', (text, expected) => {
    expect(parse(text)).toEqual(expected)
  })

  test('units forgive misspellings and plurals', () => {
    expect(unitOf('katoree')).toBe('katori')
    expect(unitOf('katorri')).toBe('katori')
    expect(unitOf('katoris')).toBe('katori')
    expect(unitOf('gilaas')).toBe('glass')
    expect(unitOf('glases')).toBe('glass')
    expect(unitOf('plaet')).toBe('plate')
    expect(unitOf('mutthii')).toBe('handful')
    expect(unitOf('KATORI')).toBe('katori')
    expect(unitOf('dal')).toBeNull()
    expect(unitOf('kachori')).toBeNull()
    expect(unitOf('paneer')).toBeNull()
  })
})

describe('resolveItems: names against the food list', () => {
  test('"do roti dedh katori dal sabzi" → roti, dal, and a sabzi to choose', () => {
    expect(resolve('do roti dedh katori dal sabzi')).toEqual([
      [2, 'roti', 'roti', true],
      [1.5, 'katori', 'dal-toor-tadka', true],
      [1, null, 'bhindi', false], // two sabzis match equally: the sheet asks
    ])
  })

  test('a combo stays one dish when it exists', () => {
    expect(resolve('rajma chawal')).toEqual([[1, null, 'rajma-chawal', true]])
  })

  test('a combo that does not exist splits into its parts', () => {
    expect(resolve('dal chawal')).toEqual([
      [1, null, 'dal-toor-tadka', true],
      [1, null, 'chawal', true],
    ])
  })

  test('misspellings resolve: amlet, panner, chhole', () => {
    expect(resolve('2 amlet')[0]?.[2]).toBe('omelette')
    expect(resolve('100 g panner')[0]?.slice(0, 3)).toEqual([100, 'g', 'paneer'])
    expect(resolve('ek katori chhole')[0]?.[2]).toBe('chole')
  })

  test('nothing found: an item with no hits, never a guess', () => {
    expect(resolve('xqzv')).toEqual([[1, null, null, false]])
  })
})

describe('portions to grams', () => {
  const cal = { katoriMl: 200 as const, rotiAttaG: 30 }
  test('the food’s own portion; the default when no unit', () => {
    expect(portionGrams(FOOD('dal-toor-tadka'), 1.5, 'katori', cal)).toEqual({
      grams: 300,
      unit: 'katori',
      assumed: false,
    })
    expect(portionGrams(FOOD('anda-ubla'), 2, null, cal)).toEqual({
      grams: 100,
      unit: 'piece',
      assumed: false,
    })
    expect(portionGrams(FOOD('paneer'), 150, 'g', cal)).toEqual({
      grams: 150,
      unit: 'g',
      assumed: false,
    })
  })

  test('"Meri katori, meri roti": the person’s sizes scale every log', () => {
    expect(
      portionGrams(FOOD('dal-toor-tadka'), 1, 'katori', { katoriMl: 155, rotiAttaG: 30 }).grams,
    ).toBe(155)
    expect(
      portionGrams(FOOD('roti'), 2, 'roti', { katoriMl: 200, rotiAttaG: 40 }).grams,
    ).toBeCloseTo(106.7, 1)
    expect(portionGrams(FOOD('roti'), 1, 'roti').grams).toBe(40) // the standard 30 g atta roti
  })

  test('a volume unit the food has no portion for converts at NIN sizes', () => {
    expect(portionGrams(FOOD('doodh'), 1, 'katori', cal).grams).toBe(200)
    expect(portionGrams(FOOD('doodh'), 1, 'cup', cal).grams).toBe(200)
    expect(portionGrams(FOOD('chai'), 2, 'tbsp', cal).grams).toBe(30)
    expect(portionGrams(FOOD('dahi'), 100, 'ml', cal).grams).toBe(100)
  })

  test('anything else falls back to the default portion, and says so', () => {
    expect(portionGrams(FOOD('roti'), 1, 'slice', cal)).toEqual({
      grams: 40,
      unit: 'roti',
      assumed: true,
    })
    const bare = { ...FOOD('roti'), portions: [] }
    expect(portionGrams(bare, 1, 'piece', cal)).toEqual({ grams: 100, unit: 'g', assumed: true })
  })
})

describe('snapshots and honest numbers', () => {
  test('a snapshot freezes per-100 g and the totals at the tadka level used', () => {
    const dal = FOOD('dal-toor-tadka')
    const s = snapshotOf(dal, 300)
    expect(s).toMatchObject({
      per100: dal.per100,
      source: 'ghar',
      total: { kcal: 330, protein: 16.5 },
    })
    expect(s.oil?.low.kcal).toBe(285)
    expect(s.oil?.high.kcal).toBe(405)
    expect(snapshotOf(dal, 300, 'high').total?.kcal).toBe(405)
    expect(snapshotOf(dal, 300, 'low').per100).toBe(dal.oil?.low)
    expect(per100At(FOOD('dahi'), 'high')).toBe(FOOD('dahi').per100) // no oil range: as-is
    // The snapshot is a copy: changing the food later never changes it.
    const frozen = JSON.parse(JSON.stringify(s)) as typeof s
    const changed = { ...dal, per100: { ...dal.per100, protein: 99 } }
    expect(snapshotOf(changed, 300).total?.protein).not.toBe(frozen.total?.protein)
    expect(frozen.total?.protein).toBe(16.5)
  })

  test('"Sirf protein" knows protein and marks energy unknown', () => {
    expect(proteinOnlySnapshot(24)).toMatchObject({
      proteinOnly: true,
      per100: null,
      total: { protein: 24 },
    })
  })

  test('energy to 10 kcal, protein to 1 g; the oil range', () => {
    expect(approx({ kcal: 147, protein: 6.4 })).toEqual({ kcal: 150, protein: 6 })
    expect(oilRange(snapshotOf(FOOD('dal-toor-tadka'), 140))).toEqual({
      kcal: 150,
      low: 130,
      high: 190,
    })
    expect(oilRange(snapshotOf(FOOD('dahi'), 200))).toBeNull()
  })

  test('the edit distance handles names longer than its reused rows', () => {
    const long = 'a'.repeat(70)
    expect(editDistance(long, `${long.slice(0, 69)}b`, 2)).toBe(1)
    expect(editDistance(long, 'b'.repeat(70), 2)).toBe(3)
  })
})

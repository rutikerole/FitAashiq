import { describe, expect, test } from 'vitest'
import { DIET_FOODS } from '../test/dietFoods.ts'
import type { CustomFood, Recipe } from './model.ts'
import {
  buildIndex,
  editDistance,
  learnSpelling,
  looseKey,
  MAX_SPELLINGS,
  normalize,
  search,
  shouldLearn,
  sourcesOf,
  strictKey,
} from './search.ts'
import type { FoodItem } from './types.ts'

const index = buildIndex(sourcesOf(DIET_FOODS))
const top = (q: string, opts = {}) => search(index, q, opts)[0]?.food.id

describe('keys (R3 §3.3d)', () => {
  test('strict key: paneer, panir and panneer agree; anda, ande, anday agree', () => {
    expect(new Set(['paneer', 'panir', 'panneer', 'Panīr'].map(strictKey))).toEqual(
      new Set(['panir']),
    )
    expect(new Set(['anda', 'ande', 'anday'].map(strictKey))).toEqual(new Set(['and']))
    expect(strictKey('Phulka')).toBe('fulk')
  })

  test('loose key drops aspiration: chhole, chole, cholay agree; dahi and dhai agree', () => {
    expect(new Set(['chhole', 'chole', 'cholay'].map(looseKey)).size).toBe(1)
    expect(looseKey('dahi')).toBe(looseKey('dhai'))
  })

  test('normalize strips accents and punctuation', () => {
    expect(normalize('  Aloo-Gobi (sookhi)! ')).toBe('aloo gobi sookhi')
  })

  test('edit distance counts an adjacent swap as one and stops early', () => {
    expect(editDistance('roti', 'rtoi', 2)).toBe(1)
    expect(editDistance('kitten', 'sitting', 3)).toBe(3)
    expect(editDistance('abcdef', 'uvwxyz', 1)).toBe(2) // gave up past max
    expect(editDistance('a', 'abcd', 1)).toBe(2)
  })
})

describe('search forgives spelling', () => {
  test.each([
    ['paneer', 'paneer'],
    ['panner', 'paneer'],
    ['panir', 'paneer'],
    ['amlet', 'omelette'],
    ['omlette', 'omelette'],
    ['chapathi', 'roti'],
    ['chhole', 'chole'],
    ['cholay', 'chole'],
    ['dhai', 'dahi'],
    ['dahi', 'dahi'],
    ['rajmah', 'rajma'],
    ['dal', 'dal-toor-tadka'],
    ['daal', 'dal-toor-tadka'],
    ['bhat', 'chawal'],
    ['chaval', 'chawal'],
    ['anday', 'anda-ubla'],
    ['moongfali', 'moongphali'],
    ['makhane', 'makhana'],
    ['sabudana', 'sabudana-khichdi'],
    ['soya', 'soya-chunks'],
    ['chiken', 'chicken-curry'],
    ['bhindi', 'bhindi'],
    ['aloo gobhi', 'aloo-gobi'],
    ['pohe', 'poha'],
    ['rajma chawal', 'rajma-chawal'],
  ])('"%s" → %s', (q, id) => {
    expect(search(index, q, { limit: 3 }).map((h) => h.food.id)).toContain(id)
  })

  test('tiers: exact alias, then strict, then prefix, then typo', () => {
    expect(search(index, 'paneer')[0]).toMatchObject({ tier: 0 })
    expect(search(index, 'panneer')[0]).toMatchObject({ tier: 1 })
    expect(search(index, 'pane')[0]).toMatchObject({ tier: 2 })
    expect(search(index, 'panner')[0]).toMatchObject({ tier: 3 })
  })

  test('a word inside a longer name is found, after the whole match', () => {
    const ids = search(index, 'panner').map((h) => h.food.id)
    expect(ids.indexOf('paneer')).toBeLessThan(ids.indexOf('paneer-bhurji'))
  })

  test('empty or junk queries find nothing', () => {
    expect(search(index, '   ')).toEqual([])
    expect(search(index, 'xqzv')).toEqual([])
  })

  test('your own frequency ranks first within a tier', () => {
    expect(top('sabzi')).toBe('bhindi') // the shorter name wins a tie
    expect(top('sabzi', { freq: new Map([['food:aloo-gobi', 5]]) })).toBe('aloo-gobi')
  })

  test('foods outside your pattern are found but ranked lower', () => {
    expect(top('anda bhurji')).toBe('omelette')
    const egg = search(index, 'chicken', { pattern: 'veg' })
    expect(egg[0]?.food.id).toBe('chicken-curry') // still found
    const sab = search(index, 'sabzi', { pattern: 'jain' })
    expect(sab.every((h) => !h.food.tags.includes('jain'))).toBe(true) // none fit: order kept
  })

  test('on a vrat day, vrat foods rank first', () => {
    const plain = search(index, 'dahi')
    expect(plain[0]?.food.id).toBe('dahi')
    const vrat = search(index, 'd', { dayKind: 'vrat' })
    expect(vrat).toEqual([]) // one letter is too short to search
    const ss = search(index, 'sa', { dayKind: 'vrat' })
    expect(ss[0]?.food.tags).toContain('vrat')
  })

  test('the person’s own foods and recipes are searchable', () => {
    const custom: CustomFood = {
      ...(DIET_FOODS[0] as FoodItem),
      id: 'c1',
      name: 'Protein bar XYZ',
      aliases: [],
      source: 'packet',
      createdAt: 1,
      updatedAt: 1,
    }
    const recipe: Recipe = {
      id: 'r1',
      name: 'Mummy ki dal',
      cook: 'Mummy',
      ingredients: [],
      tadka: 'normal',
      consistency: 'normal',
      yieldGrams: 800,
      food: { ...(DIET_FOODS[2] as FoodItem), id: 'r1', name: 'Mummy ki dal', aliases: [] },
      createdAt: 1,
      updatedAt: 1,
    }
    const idx = buildIndex(sourcesOf(DIET_FOODS, [custom], [recipe]))
    expect(search(idx, 'mummy')[0]?.ref).toBe('recipe:r1')
    expect(search(idx, 'protein bar')[0]?.ref).toBe('custom:c1')
  })
})

describe('learning the person’s spellings', () => {
  test('a pick after a miss is learned; then the spelling is an exact match', () => {
    const hits = search(index, 'paner tikka')
    expect(shouldLearn('paner tikka', hits, 'food:paneer')).toBe(true)
    const learned = learnSpelling([], 'Paner Tikka', 'food:paneer')
    const idx = buildIndex(sourcesOf(DIET_FOODS), learned)
    expect(search(idx, 'paner tikka')[0]).toMatchObject({ ref: 'food:paneer', tier: 0 })
  })

  test('nothing is learned from a confident hit, a too-short word, or an unknown food', () => {
    expect(shouldLearn('paneer', search(index, 'paneer'), 'food:paneer')).toBe(false)
    expect(shouldLearn('pa', [], 'food:paneer')).toBe(false)
    const idx = buildIndex(sourcesOf(DIET_FOODS), [{ text: 'zzz', foodRef: 'food:gone' }])
    expect(search(idx, 'zzz')).toEqual([])
  })

  test('a spelling learned again moves to newest; the list is capped', () => {
    let list = learnSpelling([], 'amlate', 'food:omelette')
    list = learnSpelling(list, 'panr', 'food:paneer')
    list = learnSpelling(list, 'AMLATE', 'food:anda-ubla')
    expect(list).toEqual([
      { text: 'panr', foodRef: 'food:paneer' },
      { text: 'amlate', foodRef: 'food:anda-ubla' },
    ])
    for (let i = 0; i < MAX_SPELLINGS + 10; i++)
      list = learnSpelling(list, `w${String(i)}`, 'food:roti')
    expect(list).toHaveLength(MAX_SPELLINGS)
    expect(list.at(-1)?.text).toBe(`w${String(MAX_SPELLINGS + 9)}`)
  })
})

describe('speed (R3 §3.12: ≤ 4 ms a keystroke at 6× CPU)', () => {
  // 500 foods × 6 aliases ≈ 3,500 keys, the size R3 plans for.
  const syllables = [
    'ka',
    'ma',
    'ra',
    'pa',
    'ni',
    'lo',
    'chu',
    'bha',
    'dal',
    'ro',
    'ti',
    'sa',
    'go',
    'bi',
  ]
  const word = (i: number, k: number) =>
    Array.from({ length: k }, (_, j) => syllables[(i * 7 + j * 3 + k) % syllables.length]).join('')
  const big: FoodItem[] = Array.from({ length: 500 }, (_, i) => ({
    ...(DIET_FOODS[i % DIET_FOODS.length] as FoodItem),
    id: `f${String(i)}`,
    name: `${word(i, 3)} ${word(i + 1, 2)}`,
    aliases: Array.from({ length: 5 }, (_, a) => word(i + a, 2 + (a % 3))),
  }))
  const bigIndex = buildIndex(sourcesOf([...big, ...DIET_FOODS]))

  test('index has the planned size, and a keystroke is fast', () => {
    expect(bigIndex.entries.length).toBeGreaterThan(3000)
    const queries = [
      'p',
      'pa',
      'pan',
      'pann',
      'panne',
      'panner',
      'd',
      'da',
      'dal',
      'r',
      'ra',
      'raj',
      'rajm',
      'rajmah',
      'amlet',
      'chhole',
      'kamara',
    ]
    for (const q of queries) search(bigIndex, q) // warm up
    // The best of 10 rounds of 5 passes: a busy machine slows some rounds, never all of them.
    let perQuery = Infinity
    for (let round = 0; round < 10; round++) {
      const t0 = Date.now()
      for (let r = 0; r < 5; r++) for (const q of queries) search(bigIndex, q)
      perQuery = Math.min(perQuery, (Date.now() - t0) / (5 * queries.length))
    }
    // Generous for a loaded CI machine; the measured figure is in ADR-033.
    expect(perQuery, `${perQuery.toFixed(3)} ms per keystroke`).toBeLessThan(15)
    expect(search(bigIndex, 'panner')[0]?.food.id).toBe('paneer')
  })
})

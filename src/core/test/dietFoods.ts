// A small hand-written food list for the diet engine's tests. Values are rounded, typical
// as-eaten figures, good enough for arithmetic; the real data comes from scripts/food (ADR-032).
import type { FoodItem, Nutrients, Portion } from '../diet/types.ts'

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
const katori = (grams = 200): Portion => ({ unit: 'katori', grams, label: '1 katori (200 ml)' })

function food(
  f: Partial<FoodItem> & Pick<FoodItem, 'id' | 'name' | 'per100' | 'portions'>,
): FoodItem {
  return {
    aliases: [],
    kind: 'dish',
    state: 'cooked',
    tags: ['veg', 'egg', 'nonveg', 'jain'],
    source: 'ghar',
    refs: [`test-${f.id}`],
    ...f,
  }
}

const ALL_VEG = ['veg', 'egg', 'nonveg'] as const
const JAIN_VEG = ['veg', 'egg', 'nonveg', 'jain'] as const
const VEGAN = ['veg', 'egg', 'nonveg', 'vegan'] as const
const VEGAN_JAIN = ['veg', 'egg', 'nonveg', 'vegan', 'jain'] as const

export const DIET_FOODS: FoodItem[] = [
  food({
    id: 'roti',
    name: 'Roti',
    aliases: ['chapati', 'chapathi', 'phulka', 'rotli', 'poli'],
    tags: [...VEGAN_JAIN],
    per100: n(270, 9, 50, 3.5, 7),
    portions: [{ unit: 'roti', grams: 40, label: '1 roti (30 g atta)' }],
  }),
  food({
    id: 'chawal',
    name: 'Chawal (paka)',
    aliases: ['rice', 'chaval', 'bhaat', 'saadam'],
    tags: [...VEGAN_JAIN],
    per100: n(130, 2.7, 28, 0.3, 0.4),
    portions: [katori(150), { unit: 'plate', grams: 250, label: '1 plate' }],
    source: 'usda',
  }),
  food({
    id: 'dal-toor-tadka',
    name: 'Toor dal (tadka)',
    aliases: ['dal', 'daal', 'arhar dal', 'toor dal', 'pappu', 'varan'],
    tags: [...VEGAN],
    per100: n(110, 5.5, 14, 3.5, 2.5),
    oil: { low: n(95, 5.5, 14, 2, 2.5), high: n(135, 5.5, 14, 6.5, 2.5) },
    portions: [katori()],
  }),
  food({
    id: 'dal-moong',
    name: 'Moong dal',
    aliases: ['moong', 'mung dal', 'peeli dal'],
    tags: [...VEGAN_JAIN],
    per100: n(100, 6, 13, 3, 2),
    portions: [katori()],
  }),
  food({
    id: 'rajma',
    name: 'Rajma',
    aliases: ['rajmah', 'kidney beans'],
    tags: [...VEGAN],
    per100: n(120, 6.5, 15, 4, 5),
    portions: [katori()],
  }),
  food({
    id: 'rajma-chawal',
    name: 'Rajma chawal',
    aliases: ['rajma rice'],
    tags: [...VEGAN],
    per100: n(125, 4.5, 21, 2.5, 3),
    portions: [{ unit: 'plate', grams: 350, label: '1 plate' }],
  }),
  food({
    id: 'chole',
    name: 'Chole',
    aliases: ['chhole', 'cholay', 'chana masala'],
    tags: [...VEGAN],
    per100: n(150, 7, 18, 5.5, 6),
    portions: [katori()],
  }),
  food({
    id: 'dahi',
    name: 'Dahi',
    aliases: ['curd', 'yogurt', 'doi', 'thayir'],
    kind: 'ingredient',
    tags: [...JAIN_VEG, 'vrat'],
    per100: n(60, 3.1, 4.7, 3.3, 0),
    portions: [katori(), { unit: 'bowl', grams: 300, label: '1 bowl' }],
    source: 'usda',
  }),
  food({
    id: 'doodh',
    name: 'Doodh',
    aliases: ['milk', 'dudh'],
    kind: 'ingredient',
    tags: [...JAIN_VEG, 'vrat'],
    per100: n(62, 3.2, 4.8, 3.3, 0),
    portions: [{ unit: 'glass', grams: 250, label: '1 glass (250 ml)' }],
    source: 'usda',
  }),
  food({
    id: 'paneer',
    name: 'Paneer',
    aliases: ['panir', 'cottage cheese'],
    kind: 'ingredient',
    state: 'raw',
    tags: [...JAIN_VEG, 'vrat'],
    per100: n(320, 26, 3, 23, 0),
    portions: [{ unit: 'piece', grams: 25, label: '1 tukda (25 g)' }],
    source: 'cofid',
  }),
  food({
    id: 'paneer-bhurji',
    name: 'Paneer bhurji',
    tags: [...ALL_VEG],
    per100: n(260, 15, 6, 20, 1),
    portions: [katori(150)],
  }),
  food({
    id: 'anda-ubla',
    name: 'Anda (ubla)',
    aliases: ['anda', 'ande', 'egg', 'boiled egg'],
    tags: ['egg', 'nonveg'],
    per100: n(155, 12.6, 1.1, 10.6, 0),
    portions: [{ unit: 'piece', grams: 50, label: '1 anda' }],
    source: 'usda',
  }),
  food({
    id: 'omelette',
    name: 'Omelette',
    aliases: ['amlet', 'omlet', 'anda bhurji'],
    tags: ['egg', 'nonveg'],
    per100: n(190, 11, 2, 15, 0.5),
    portions: [{ unit: 'piece', grams: 120, label: '1 omelette (2 ande)' }],
  }),
  food({
    id: 'poha',
    name: 'Poha',
    aliases: ['pohe', 'aval'],
    tags: [...ALL_VEG, 'vegan'],
    per100: n(160, 3, 27, 4.5, 1.5),
    portions: [{ unit: 'plate', grams: 180, label: '1 plate' }],
  }),
  food({
    id: 'aloo-gobi',
    name: 'Aloo gobi sabzi',
    aliases: ['aloo gobhi', 'sabzi'],
    tags: [...VEGAN],
    per100: n(95, 2, 11, 5, 2.5),
    portions: [katori(150)],
  }),
  food({
    id: 'bhindi',
    name: 'Bhindi sabzi',
    aliases: ['bhindi', 'okra', 'sabzi'],
    tags: [...VEGAN],
    per100: n(110, 2.2, 9, 7.5, 3.5),
    portions: [katori(150)],
  }),
  food({
    id: 'chicken-curry',
    name: 'Chicken curry',
    aliases: ['murgh', 'chicken'],
    tags: ['nonveg'],
    per100: n(165, 15, 4, 10, 0.5),
    portions: [katori()],
  }),
  food({
    id: 'soya-chunks',
    name: 'Soya chunks (sookhe)',
    aliases: ['soya', 'soya badi', 'nutrela'],
    kind: 'ingredient',
    state: 'raw',
    tags: [...VEGAN_JAIN],
    per100: n(345, 52, 33, 0.5, 13),
    portions: [{ unit: 'handful', grams: 25, label: '1 mutthi (25 g)' }],
    source: 'usda',
  }),
  food({
    id: 'bhuna-chana',
    name: 'Bhuna chana',
    aliases: ['roasted chana', 'chana'],
    kind: 'ingredient',
    tags: [...VEGAN_JAIN],
    per100: n(370, 20, 58, 5, 17),
    portions: [{ unit: 'handful', grams: 30, label: '1 mutthi (30 g)' }],
    source: 'usda',
  }),
  food({
    id: 'moongphali',
    name: 'Moongphali',
    aliases: ['peanuts', 'mungfali', 'singdana'],
    kind: 'ingredient',
    tags: [...VEGAN_JAIN, 'vrat'],
    per100: n(585, 24, 21, 50, 8),
    portions: [{ unit: 'handful', grams: 30, label: '1 mutthi (30 g)' }],
    source: 'usda',
  }),
  food({
    id: 'makhana',
    name: 'Makhana',
    aliases: ['fox nuts', 'phool makhana'],
    kind: 'ingredient',
    tags: [...VEGAN_JAIN, 'vrat'],
    per100: n(350, 9.7, 77, 0.1, 14),
    portions: [{ unit: 'handful', grams: 15, label: '1 mutthi (15 g)' }],
    source: 'proxy',
  }),
  food({
    id: 'sabudana-khichdi',
    name: 'Sabudana khichdi',
    aliases: ['sabudana', 'sago khichdi'],
    tags: ['veg', 'egg', 'nonveg', 'vrat'],
    per100: n(190, 1.5, 32, 6.5, 1),
    portions: [{ unit: 'plate', grams: 200, label: '1 plate' }],
  }),
  food({
    id: 'chai',
    name: 'Chai',
    aliases: ['tea', 'chay', 'cutting'],
    tags: [...JAIN_VEG],
    per100: n(45, 1.5, 6, 1.6, 0),
    portions: [{ unit: 'cup', grams: 120, label: '1 cup' }],
  }),
  food({
    id: 'whey',
    name: 'Whey protein',
    aliases: ['whey', 'protein powder'],
    kind: 'ingredient',
    state: 'raw',
    tags: [...JAIN_VEG],
    per100: n(390, 78, 8, 6, 0),
    portions: [{ unit: 'scoop', grams: 30, label: '1 scoop (30 g)' }],
    source: 'proxy',
  }),
]

export const FOOD = (id: string): FoodItem => {
  const f = DIET_FOODS.find((x) => x.id === id)
  if (!f) throw new Error(`no test food ${id}`)
  return f
}

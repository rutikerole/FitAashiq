// src/core/diet/types.ts
export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
} // per 100 g AS EATEN
export type FoodSource = 'usda' | 'cofid' | 'ghar' | 'packet' | 'proxy'
export type DietTag = 'veg' | 'egg' | 'nonveg' | 'vegan' | 'jain' | 'vrat'
export type PortionUnit =
  | 'katori'
  | 'roti'
  | 'piece'
  | 'glass'
  | 'cup'
  | 'tbsp'
  | 'tsp'
  | 'handful'
  | 'plate'
  | 'slice'
  | 'scoop'
  | 'bowl'
  | 'g'
  | 'ml'
export interface Portion {
  unit: PortionUnit
  grams: number
  label: string
} // label in Hinglish, e.g. "1 katori (200 ml)"
export interface FoodItem {
  id: string // stable slug, e.g. 'dal-toor-tadka'
  name: string // display, e.g. 'Toor dal (tadka)'
  aliases: string[] // search: Hinglish, Hindi in Latin script, common misspellings
  kind: 'ingredient' | 'dish'
  state: 'raw' | 'cooked'
  tags: DietTag[] // diet patterns it fits (a food is 'jain' only if it has no root veg, onion or garlic)
  per100: Nutrients // at the 'normal' oil level for dishes
  oil?: { low: Nutrients; high: Nutrients } // per 100 g at the low and high tadka levels
  portions: Portion[] // first = default
  source: FoodSource
  refs: string[] // FDC ids / CoFID codes / our recipe id
}

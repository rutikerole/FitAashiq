// Every Khana dish, in build order (a recipe may use the dishes before it). ADR-032.
import type { Recipe } from '../../../core/diet/compose.ts'
import { MEALS } from './recipes-meals.ts'
import { SNACKS } from './recipes-snacks.ts'
import { STAPLES } from './recipes-staples.ts'
import { SWEETS } from './recipes-sweets.ts'

export const RECIPES: Recipe[] = [...STAPLES, ...MEALS, ...SNACKS, ...SWEETS]

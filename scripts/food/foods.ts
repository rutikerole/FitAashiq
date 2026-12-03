// Ingredients + our recipes → the food list Khana ships (ADR-032). Shared by the build script and
// by the test that proves the committed foods.json is current.
import { compose } from '../../src/core/diet/compose.ts'
import type { FoodItem } from '../../src/core/diet/types.ts'
import { RECIPES } from '../../src/modules/diet/data/recipes.ts'

/** Recipes may build on earlier ones (khoya → barfi), so they compose in order. */
export function buildFoods(ingredients: FoodItem[], recipes = RECIPES): FoodItem[] {
  const byId = new Map<string, FoodItem>()
  for (const f of ingredients) {
    if (byId.has(f.id)) throw new Error(`duplicate id ${f.id}`)
    byId.set(f.id, f)
  }
  const dishes: FoodItem[] = []
  for (const r of recipes) {
    if (byId.has(r.id)) throw new Error(`duplicate id ${r.id}`)
    const dish = compose(r, (id) => byId.get(id))
    byId.set(dish.id, dish)
    dishes.push(dish)
  }
  return [...ingredients, ...dishes]
}

/** Stable, reviewable JSON (Prettier formats it after the build; Vite minifies it for the phone). */
export function serialiseFoods(foods: FoodItem[]): string {
  return `${JSON.stringify(foods)}\n`
}

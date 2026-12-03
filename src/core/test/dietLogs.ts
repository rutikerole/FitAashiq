// Builds food logs for the diet engine's tests.
import { snapshotOf } from '../diet/parse.ts'
import type { FoodLog, MealSlot } from '../diet/model.ts'
import { FOOD } from './dietFoods.ts'

let n = 0
/** A log of `qty` default portions of a test food on a day, in a slot. */
export function logOf(
  day: string,
  slot: MealSlot,
  id: string,
  qty = 1,
  extra: Partial<FoodLog> = {},
): FoodLog {
  const food = FOOD(id)
  const portion = food.portions[0]
  const grams = qty * (portion?.grams ?? 100)
  return {
    id: `log-${String(++n)}`,
    day,
    slot,
    foodRef: `food:${id}`,
    name: food.name,
    qty,
    unit: portion?.unit ?? 'g',
    grams,
    snapshot: snapshotOf(food, grams),
    at: new Date(`${day}T12:00:00`).getTime() + n,
    ...extra,
  }
}

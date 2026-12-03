// @vitest-environment node
import { expect, test } from 'vitest'
import { EXERCISES } from '../../../../core/data/exercises.ts'
import { exercise } from '../../../../core/engine/candidates.ts'
import { perHand } from './perHand.ts'

test('a dumbbell in each hand is per hand; one dumbbell, one arm or a barbell is not', () => {
  for (const id of [
    'db-lateral-raise',
    'db-bench-press',
    'incline-db-press',
    'db-curl',
    'db-romanian-deadlift',
    'seated-db-shoulder-press',
  ])
    expect(perHand(exercise(id)), id).toBe(true)
  for (const id of [
    'goblet-squat', // one dumbbell at the chest
    'db-pullover', // one dumbbell, both palms
    'overhead-db-extension',
    'db-hip-thrust', // one dumbbell on the hips
    'one-arm-db-row', // one side at a time: the weight is what was lifted
    'db-bulgarian-split-squat',
    'farmer-carry', // timed
    'barbell-bench-press',
    'pallof-press',
  ])
    expect(perHand(exercise(id)), id).toBe(false)
})

test('every two-sided dumbbell lift whose cues hold a single dumbbell is excluded', () => {
  const single = /\b(one|a|a light) dumbbell\b|\bdumbbell on\b/i
  const holdsOne = EXERCISES.filter(
    (e) =>
      e.load === 'weight' &&
      !e.unilateral &&
      e.equipment.includes('dumbbell') &&
      e.cues.some((c) => single.test(c)),
  )
  expect(holdsOne.length).toBeGreaterThan(0)
  for (const e of holdsOne) expect(perHand(e), e.id).toBe(false)
})

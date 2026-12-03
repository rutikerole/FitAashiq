// A dumbbell pair is logged per dumbbell: where the weight is entered it says so ("kg/haath",
// heard "kg per hand"),
// by the same rule Progress, Summary and the story card label it with (perHand, ADR-030).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { perHand } from '../../../core/perHand.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

/** Starts a home-dumbbell workout whose first exercise does (or doesn't) use a pair. */
async function startWith(pair: boolean) {
  for (const daysPerWeek of [2, 3, 4, 5]) {
    for (const goal of ['muscle', 'strength', 'general'] as const) {
      await deleteAllData(db)
      const profile = makeProfile({ nickname: 'Rutu', equipment: 'home', daysPerWeek, goal })
      const plan = await saveProfileAndPlan(profile)
      const s = await startSession({ plan, profile, units: 'metric' })
      const first = s.items[0]
      if (
        first &&
        exercise(first.exerciseId).load === 'weight' &&
        perHand(exercise(first.exerciseId)) === pair
      )
        return exercise(first.exerciseId)
    }
  }
  throw new Error(`no home plan starts with a ${pair ? 'dumbbell pair' : 'single-load'} lift`)
}

test('a dumbbell pair asks for the weight per haath', async () => {
  const e = await startWith(true)
  window.location.hash = '#/workout'
  render(<App />)
  const weight = await screen.findByRole(
    'button',
    { name: /^Weight: .* kg per hand\. Tap to type$/ },
    { timeout: 5000 },
  )
  expect(weight.textContent).toMatch(/kg\/haath$/)
  // The keypad says the same: shown "kg/haath", heard "kg per hand".
  fireEvent.click(weight)
  const shown = await screen.findByText('kg/haath', { selector: '[aria-hidden="true"]' })
  expect(shown.parentElement?.textContent).toBe('kg/haathkg per hand')
  expect(screen.getByText(e.name, { selector: '[data-logger] *' })).toBeTruthy()
})

test('a single-load lift keeps plain kg', async () => {
  await startWith(false)
  window.location.hash = '#/workout'
  render(<App />)
  expect(
    await screen.findByRole('button', { name: /^Weight: .* kg\. Tap to type$/ }, { timeout: 5000 }),
  ).toBeTruthy()
})

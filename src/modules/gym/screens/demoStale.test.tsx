import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

// A tab still on the old version after an update: the demo's chunk is gone.
vi.mock('../../../ui/demo/ExerciseDemo.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

const { App } = await import('../../../app/App.tsx')
const { makeProfile } = await import('../../../core/test/fixtures.ts')
const { db } = await import('../../../db/db.ts')
const { deleteAllData, saveProfileAndPlan } = await import('../../../db/repo.ts')

test('the exercise page offers no "Pause demo" when the demo could not load', async () => {
  await deleteAllData(db)
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  window.location.hash = '#/progress/exercise/leg-press'
  render(<App />)
  expect(
    await screen.findByText(/Demo is not available right now/, {}, { timeout: 5000 }),
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Pause demo|Play demo/ })).toBeNull()
})

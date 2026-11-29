import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

// After an update removed the old chunks, this tab can no longer load Progress.
vi.mock('../modules/gym/screens/Progress.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

const pwa = await import('../platform/pwaStore.ts')
const { App } = await import('./App.tsx')
const { makeProfile } = await import('../core/test/fixtures.ts')
const { db } = await import('../db/db.ts')
const { deleteAllData, discardSession, saveProfileAndPlan, startSession } =
  await import('../db/repo.ts')

beforeEach(async () => {
  await deleteAllData(db)
  sessionStorage.clear()
})

test('a screen whose code is gone never reloads mid-workout; it waits, then reloads once', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const session = await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/workout'
  render(<App />)
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  window.location.hash = '#/progress' // leaves the workout for Progress
  expect(await screen.findByText('Naya version aa gaya hai', {}, { timeout: 5000 })).toBeTruthy()
  expect(reload).not.toHaveBeenCalled()
  await discardSession(session.id) // the workout is over
  await waitFor(
    () => {
      expect(reload).toHaveBeenCalledTimes(1)
    },
    { timeout: 3000 },
  )
  reload.mockRestore()
})

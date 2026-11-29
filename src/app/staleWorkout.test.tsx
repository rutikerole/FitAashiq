import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

// The workout screen's own chunk is gone (a tab on the old version after an update).
vi.mock('../modules/gym/screens/Workout.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

const pwa = await import('../platform/pwaStore.ts')
const { App } = await import('./App.tsx')
const { makeProfile } = await import('../core/test/fixtures.ts')
const { db } = await import('../db/db.ts')
const { deleteAllData, saveProfileAndPlan, startSession } = await import('../db/repo.ts')

beforeEach(async () => {
  await deleteAllData(db)
  sessionStorage.clear()
})

test('the workout screen whose code is gone reloads (nothing of it is in this tab), never a dead end', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/'
  render(<App />)
  await screen.findByText('Workout chal raha hai', {}, { timeout: 5000 }) // Home, workout known
  window.location.hash = '#/workout' // "Resume karo": the workout's code is gone
  await waitFor(() => {
    expect(reload).toHaveBeenCalledTimes(1)
  })
  expect(screen.queryByText('Naya version aa gaya hai')).toBeNull()
  reload.mockRestore()
})

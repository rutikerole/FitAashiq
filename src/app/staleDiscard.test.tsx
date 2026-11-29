import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

// After an update removed the old chunks, this tab can no longer load Progress. (Its own
// file: React.lazy caches a screen's load for the module's life, so each case needs a fresh one.)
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

test('after a discard the old build still reloads once, on Home, where nothing noticed it', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const session = await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/workout'
  render(<App />)
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  window.location.hash = '#/progress' // a stale screen: this tab is on an old build
  await screen.findByText('Naya version aa gaya hai', {}, { timeout: 5000 })
  window.location.hash = '#/' // back to Home, then the workout is discarded
  await discardSession(session.id)
  await waitFor(
    () => {
      expect(reload).toHaveBeenCalledTimes(1)
    },
    { timeout: 3000 },
  )
  await new Promise((r) => setTimeout(r, 1500))
  expect(reload).toHaveBeenCalledTimes(1) // once, not a loop
  reload.mockRestore()
})

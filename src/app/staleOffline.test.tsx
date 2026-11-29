import { render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

// Progress's chunk can't load (its own file: React.lazy caches a screen's load per module).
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

test("offline before install, a stale screen mid-workout never schedules a reload into the browser's offline page", async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false) // no service worker in jsdom
  try {
    const profile = makeProfile({ nickname: 'Rutu' })
    const plan = await saveProfileAndPlan(profile)
    const session = await startSession({ plan, profile, units: 'metric' })
    window.location.hash = '#/workout'
    render(<App />)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    window.location.hash = '#/progress'
    // Offline before install: no new version is known, so the screen doesn't claim one.
    await screen.findByText('Yeh screen abhi load nahi hui', {}, { timeout: 5000 })
    await discardSession(session.id)
    // The person decides when: a Reload button, and nothing automatic.
    const button = await screen.findByRole('button', { name: 'Reload' }, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 1500))
    expect(reload).not.toHaveBeenCalled()
    button.click()
    expect(reload).toHaveBeenCalledTimes(1)
  } finally {
    online.mockRestore()
    reload.mockRestore()
  }
})

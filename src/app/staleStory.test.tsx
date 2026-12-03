// The story card is loaded on tap. After an update removed the old chunks, this tab can no longer
// load it: the same rules as a lazy screen (ADR-016), and never a raw module URL (pass 78).
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const URL_IN_ERROR = 'http://localhost:4385/assets/StorySheet-Bv1Mdvve.js'
vi.mock('../ui/share/StorySheet.tsx', () => {
  throw new TypeError(`Failed to fetch dynamically imported module: ${URL_IN_ERROR}`)
})

const pwa = await import('../platform/pwaStore.ts')
const { App } = await import('./App.tsx')
const { makeProfile } = await import('../core/test/fixtures.ts')
const { db } = await import('../db/db.ts')
const { deleteAllData, discardSession, finishSession, logSet, saveProfileAndPlan, startSession } =
  await import('../db/repo.ts')

beforeEach(async () => {
  await deleteAllData(db)
  sessionStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** A finished workout to look back on, and optionally one in progress. */
async function seed({ active }: { active: boolean }) {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await db.settings.update('me', { motion: 'reduced' })
  const done = await startSession({ plan, profile, units: 'metric' })
  const item = done.items[0]
  if (!item) throw new Error('empty session')
  await logSet(done, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work')
  await finishSession(done.id)
  const running = active ? await startSession({ plan, profile, units: 'metric' }) : undefined
  return { done, running }
}

async function tapStory() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Story share karo' }, { timeout: 20_000 }),
  )
}

/** The toasts on screen, by their text. */
const toasts = () => [...document.querySelectorAll('[role="status"]')].map((t) => t.textContent)

test('mid-workout, an old summary’s story card waits for the new version: no reload, no raw URL', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const { done, running } = await seed({ active: true })
  window.location.hash = `#/progress/session/${done.id}`
  render(<App />)
  await tapStory()
  expect(
    await screen.findByText(/Naya version aa gaya hai\. Story card workout ke baad khulega/),
  ).toBeTruthy()
  expect(toasts().join(' ')).not.toMatch(/http|Failed to fetch|Dobara try karo/)
  expect(reload).not.toHaveBeenCalled()
  // The reload was requested: it happens once the workout is over.
  await discardSession(running?.id ?? '')
  await waitFor(
    () => {
      expect(reload).toHaveBeenCalledTimes(1)
    },
    { timeout: 3000 },
  )
})

test('with no workout on, it reloads onto the new version, once; never a raw URL', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const { done } = await seed({ active: false })
  window.location.hash = `#/progress/session/${done.id}`
  render(<App />)
  await tapStory()
  await waitFor(() => {
    expect(reload).toHaveBeenCalledTimes(1)
  })
  // Still failing after that one reload (here the page never really reloaded): it says so kindly
  // and does not loop.
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Story share karo' })).toHaveProperty(
      'disabled',
      false,
    )
  })
  await tapStory()
  expect(
    await screen.findByText(/Story card abhi load nahi hua\. Online hoke app reload/),
  ).toBeTruthy()
  expect(reload).toHaveBeenCalledTimes(1)
  expect(toasts().join(' ')).not.toMatch(/http|Failed to fetch/)
})

test('offline before the app was installed, it stays in the app instead of reloading away', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const { done } = await seed({ active: false })
  window.location.hash = `#/progress/session/${done.id}`
  render(<App />)
  await tapStory()
  expect(await screen.findByText(/Story card abhi load nahi hua/)).toBeTruthy()
  expect(reload).not.toHaveBeenCalled()
  expect(toasts().join(' ')).not.toMatch(/http|Failed to fetch/)
})

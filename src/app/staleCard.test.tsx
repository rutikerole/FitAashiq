// The Rishta and shaadi cards are loaded on tap, from the Rishta sheet ("Shaadi card banao") and
// from the level-up ceremony. After an update removed the old chunks this tab can no longer load
// them. Device pass 83: mid-workout that said "App reload karke dobara try karna", which would
// either fail again or cut into the workout. Now the story card's rules (chunks.ts, ADR-016): mid-
// workout the card waits for the new version after the workout; otherwise reload once; offline
// before install, a kind word and no reload. Never a raw module URL.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const URL_IN_ERROR = 'http://localhost:4385/assets/RishtaCardSheet-4hnRwoek.js'
vi.mock('../ui/share/RishtaCardSheet.tsx', () => {
  throw new TypeError(`Failed to fetch dynamically imported module: ${URL_IN_ERROR}`)
})

const pwa = await import('../platform/pwaStore.ts')
const { ToastContext } = await import('../ui/components/toastContext.ts')
const { LEVELS, rishta } = await import('../core/engine/rishta.ts')
const { RishtaSheet } = await import('../modules/gym/components/rishta/RishtaSheet.tsx')
const { LevelUp } = await import('../modules/gym/components/rishta/LevelUp.tsx')
const { makeProfile } = await import('../core/test/fixtures.ts')
const { db } = await import('../db/db.ts')
const { deleteAllData, saveProfileAndPlan, startSession } = await import('../db/repo.ts')

const DAY = 86_400_000
const START = rishta({
  sessions: [],
  sets: [],
  goal: 3,
  paused: new Set(),
  noEstimate: () => false,
  now: Date.now(),
})
const top = LEVELS[LEVELS.length - 1]
const SAAT_JANAM = {
  ...START,
  level: LEVELS.length,
  name: top?.name ?? '',
  line: top?.line ?? '',
  next: null,
  toNext: null,
  progress: 1,
}

beforeEach(async () => {
  await deleteAllData(db)
  sessionStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function workoutOn() {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await startSession({ plan, profile, units: 'metric' })
}

function spies() {
  return {
    reload: vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined),
    request: vi.spyOn(pwa, 'requestReload').mockImplementation(() => undefined),
    toast: vi.fn(),
  }
}

function rishtaSheet(toast: (text: string, tone?: string) => void) {
  return render(
    <ToastContext value={toast}>
      <RishtaSheet
        open
        rishta={SAAT_JANAM}
        badges={[]}
        since={Date.now() - 30 * DAY}
        onClose={vi.fn()}
        onReplay={vi.fn()}
      />
    </ToastContext>,
  )
}

function ceremony(toast: (text: string, tone?: string) => void, level: number) {
  return render(
    <ToastContext value={toast}>
      <LevelUp rishta={START} level={level} onShown={vi.fn()} onDone={vi.fn()} />
    </ToastContext>,
  )
}

/** Taps the card button and waits for the failed import and the toast that follows it. */
async function tapCard(name: string, toast: ReturnType<typeof vi.fn>) {
  const calls = toast.mock.calls.length
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
    await vi.dynamicImportSettled()
  })
  await vi.waitFor(() => {
    expect(toast.mock.calls.length).toBe(calls + 1)
  })
  return String(toast.mock.calls.at(-1)?.[0])
}

test('mid-workout, the Rishta sheet’s shaadi card waits for the new version: no reload now, no raw URL', async () => {
  const { reload, request, toast } = spies()
  await workoutOn()
  rishtaSheet(toast)
  const said = await tapCard('Shaadi card banao', toast)
  expect(said).toBe(
    'Naya version aa gaya hai. Shaadi card workout ke baad khulega, naye version pe. Workout safe hai.',
  )
  expect(said).not.toMatch(/http|Failed to fetch|dobara try karna/)
  expect(reload).not.toHaveBeenCalled()
  // The reload is asked for: it runs once the workout is over (pwaStore, App).
  expect(request).toHaveBeenCalledTimes(1)
})

test('mid-workout, the ceremony’s card says the same, naming the card its button names', async () => {
  const { reload, request, toast } = spies()
  await workoutOn()
  const a = ceremony(toast, 3)
  expect(await tapCard('Rishta card banao', toast)).toBe(
    'Naya version aa gaya hai. Rishta card workout ke baad khulega, naye version pe. Workout safe hai.',
  )
  a.unmount()
  ceremony(toast, LEVELS.length)
  expect(await tapCard('Shaadi card banao', toast)).toMatch(
    /^Naya version aa gaya hai\. Shaadi card workout ke baad khulega/,
  )
  expect(reload).not.toHaveBeenCalled()
  expect(request).toHaveBeenCalledTimes(2)
})

test('with no workout on, it reloads onto the new version, once, and does not loop', async () => {
  const { reload, request, toast } = spies()
  rishtaSheet(toast)
  expect(await tapCard('Shaadi card banao', toast)).toBe(
    'Naya version aa gaya hai. App reload ho raha hai; phir shaadi card khol lena.',
  )
  expect(reload).toHaveBeenCalledTimes(1)
  // Still failing after that one reload (here the page never really reloaded): said kindly.
  expect(await tapCard('Shaadi card banao', toast)).toBe(
    'Shaadi card abhi load nahi hua. Online hoke app reload karo, phir dobara try karna.',
  )
  expect(reload).toHaveBeenCalledTimes(1)
  expect(request).not.toHaveBeenCalled()
})

test('the ceremony, with no workout on, reloads once too', async () => {
  const { reload, toast } = spies()
  ceremony(toast, 2)
  expect(await tapCard('Rishta card banao', toast)).toBe(
    'Naya version aa gaya hai. App reload ho raha hai; phir rishta card khol lena.',
  )
  expect(reload).toHaveBeenCalledTimes(1)
})

test('offline before the app was installed, it stays in the app and says why', async () => {
  const { reload, request, toast } = spies()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  rishtaSheet(toast)
  expect(await tapCard('Shaadi card banao', toast)).toBe(
    'Shaadi card abhi load nahi hua. Online hoke app reload karo, phir dobara try karna.',
  )
  expect(reload).not.toHaveBeenCalled()
  // Mid-workout, offline: the workout is safe, and nothing is promised for later.
  await workoutOn()
  expect(await tapCard('Shaadi card banao', toast)).toBe(
    'Shaadi card abhi load nahi hua (offline ho?). Workout safe hai; online hoke app reload karna.',
  )
  expect(reload).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})

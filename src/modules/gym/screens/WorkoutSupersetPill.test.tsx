// "Naya tu jeeta" in a superset (ADR-028 §3, device pass 83). A1 beats its ghost and the logger
// goes straight to A2 with no rest, so "Set done" now logs A2. The pill used to pop on that button
// for 2.6 s, hiding its label, and a tap under it logged A2 unseen. Now the pill pops above the dock
// whenever the button has moved on to another exercise; on the same exercise it stays on the
// button. Through the real app and a real (fake-indexeddb) database. Where "above" is drawn:
// scripts/nayaTuPlacement.test.ts (jsdom has no layout).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  logSet,
  saveProfileAndPlan,
  startSession,
} from '../../../db/repo.ts'

const DAY = 86_400_000

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

const setDone = () => screen.getByRole('button', { name: /Set done/ })
async function tapWhenReady(button: () => HTMLElement) {
  await waitFor(
    () => {
      expect(button().getAttribute('aria-disabled')).not.toBe('true')
    },
    { timeout: 3000 },
  )
  fireEvent.click(button())
}
const pill = () => screen.queryByText('Naya tu jeeta')?.closest('[data-place]') ?? null

/**
 * A one-day plan opening with superset A, and one finished workout before today in which A1 was
 * lifted once. Today's logger prefills last time's numbers, so one more rep beats the ghost.
 */
async function supersetTrainedBefore() {
  const profile = makeProfile({
    nickname: 'Rutu',
    sessionMinutes: 45,
    experience: 'intermediate',
    daysPerWeek: 1,
  })
  const plan = await saveProfileAndPlan(profile)
  const at = Date.now() - 3 * DAY
  const s = await startSession({ plan, profile, units: 'metric' }, db, at)
  const [a1, a2] = s.items.filter((i) => i.superset === 'A')
  if (!a1 || !a2) throw new Error('day 1 should open with a superset A')
  const e = exercise(a1.exerciseId)
  const kg = e.load === 'weight' ? 20 : null
  const value = e.load === 'time' ? { reps: null, sec: 30 } : { reps: 8, sec: null }
  await logSet(s, a1, { kg, ...value, rir: 2 }, 'work', db, at)
  await finishSession(s.id, db, at + 3_600_000)
  return { a1: e, a2: exercise(a2.exerciseId) }
}

test(
  'in a superset the pill pops above the dock: "Set done", now A2’s, is never covered, and a double tap still logs one set',
  { timeout: 30_000 },
  async () => {
    const { a1, a2 } = await supersetTrainedBefore()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const card = await screen.findByRole('region', { name: a1.name })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^A1 · Set 1 of/)
    const up = a1.load === 'time' ? 'Increase Seconds' : 'Increase Reps'
    await tapWhenReady(() => screen.getByRole('button', { name: up }))

    // Set done, and a second touch right behind it (a double tap). Freeze the guard's clock so
    // jsdom's speed can't decide the outcome.
    await tapWhenReady(setDone)
    const t = performance.now()
    const frozen = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      await screen.findByText(/^A2 · Set 1 of/, {}, { timeout: 5000 })
      fireEvent.click(setDone())
      await new Promise((r) => setTimeout(r, 300))
      expect(await db.sets.count()).toBe(2) // last time's one, and A1 today: nothing for A2
    } finally {
      frozen.mockRestore()
    }

    // The win is celebrated, above the dock: not on "Set done", which now logs A2.
    await waitFor(() => {
      expect(pill()).not.toBeNull()
    })
    expect(pill()?.getAttribute('data-place')).toBe('above')
    const done = setDone()
    expect(pill()?.contains(done)).toBe(false)
    expect(within(done).getByText('Set done')).toBeTruthy()
    // The logger in plain sight names the exercise "Set done" will log.
    expect(
      screen.getByRole('group', { name: (n) => n.startsWith(`${a2.name}: set 1 of `) }),
    ).toBeTruthy()
  },
)

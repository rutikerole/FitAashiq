// A dumbbell pair is logged per dumbbell: where the weight is entered it says so ("kg/haath",
// heard "kg per hand"),
// by the same rule Progress, Summary and the story card label it with (perHand, ADR-030).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { prText } from '../components/workout/prText.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { perHand } from '../../../core/perHand.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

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

test('a new record on a dumbbell pair is celebrated per haath (pass 84)', () => {
  const pair = exercise('db-floor-press')
  const bar = exercise('barbell-back-squat')
  expect(perHand(pair)).toBe(true)
  const pr = { kind: 'weight', value: 12, previous: 10 } as Parameters<typeof prText>[0]
  // Shown "kg/haath", read "kg per hand" (never "kg slash haath", pass 86).
  expect(prText(pr, pair, 'metric')).toEqual({
    value: { shown: '12 kg/haath', spoken: '12 kg per hand' },
    delta: { shown: '+2 kg/haath', spoken: '+2 kg per hand' },
  })
  expect(prText(pr, bar, 'metric')).toEqual({
    value: { shown: '12 kg', spoken: '12 kg' },
    delta: { shown: '+2 kg', spoken: '+2 kg' },
  })
  const e1rm = { kind: 'e1rm', value: 14, previous: 12 } as Parameters<typeof prText>[0]
  expect(prText(e1rm, pair, 'metric').delta).toEqual({
    shown: '+2 kg/haath est. 1RM',
    spoken: '+2 kg per hand est. 1RM',
  })
})

test(
  'a "Naya tu" gain on a dumbbell pair is per haath too: the ghost line, the pill and the announcement (pass 86)',
  { timeout: 30_000 },
  async () => {
    // A home workout that starts with a dumbbell pair, and a finished workout before today in
    // which that pair was lifted at 10 kg × 8.
    let found = false
    for (const daysPerWeek of [2, 3, 4, 5])
      for (const goal of ['muscle', 'strength', 'general'] as const) {
        if (found) break
        await deleteAllData(db)
        const profile = makeProfile({ nickname: 'Rutu', equipment: 'home', daysPerWeek, goal })
        const plan = await saveProfileAndPlan(profile)
        const at = Date.now() - 3 * 86_400_000
        const before = await startSession({ plan, profile, units: 'metric' }, db, at)
        await finishSession(before.id, db, at + 3_600_000)
        const today = await startSession({ plan, profile, units: 'metric' })
        const item = today.items[0]
        if (!item || !perHand(exercise(item.exerciseId))) continue
        await db.sets.add({
          id: `${before.id}-0`,
          sessionId: before.id,
          exerciseId: item.exerciseId,
          slotId: 'x',
          order: 0,
          kind: 'work',
          kg: 10,
          reps: 8,
          sec: null,
          rir: 2,
          doneAt: at + 60_000,
        })
        found = true
      }
    if (!found) throw new Error('no home plan starts with a dumbbell pair')
    window.location.hash = '#/workout'
    render(<App />)
    const panel = () => document.getElementById('set-panel') as HTMLElement
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    expect(await within(panel()).findByText('Purana tu', {}, { timeout: 5000 })).toBeTruthy()
    // 12 kg × 8 against 10 kg × 8.
    fireEvent.click(screen.getByRole('button', { name: /^Weight: / }))
    const pad = await screen.findByRole('dialog')
    for (const k of '12') fireEvent.click(within(pad).getByRole('button', { name: k }))
    fireEvent.click(within(pad).getByRole('button', { name: 'Done' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    fireEvent.click(screen.getByRole('button', { name: /^Reps: / }))
    const pad2 = await screen.findByRole('dialog')
    fireEvent.click(within(pad2).getByRole('button', { name: '8' }))
    fireEvent.click(within(pad2).getByRole('button', { name: 'Done' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    // The ghost line: shown "+2 kg/haath", read "+2 kg per hand".
    expect(within(panel()).getByText('+2 kg/haath').getAttribute('aria-hidden')).toBe('true')
    expect(within(panel()).getByText('+2 kg per hand').className).toBe('visually-hidden')
    const done = screen.getByRole('button', { name: /Set done/ })
    await waitFor(() => {
      expect(done.getAttribute('aria-disabled')).not.toBe('true')
    })
    fireEvent.click(done)
    // The announcement says "per hand"; the pill (aria-hidden) shows "/haath".
    expect(
      await screen.findByText(
        /Naya tu jeeta: \+2 kg per hand vs last time\./,
        {},
        { timeout: 5000 },
      ),
    ).toBeTruthy()
    const pill = screen.getByText('Naya tu jeeta').closest('[data-place]')
    expect(pill?.textContent).toContain('+2 kg/haath')
  },
)

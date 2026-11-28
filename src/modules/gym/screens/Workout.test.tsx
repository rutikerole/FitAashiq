import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, saveProfileAndPlan } from '../../../db/repo.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

test('a superset goes A1 → A2 with no rest, then rests once and returns to A1', async () => {
  const plan = await saveProfileAndPlan(
    makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
  )
  const first = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
  const [a1, a2] = first.map((s) => exercise(s.exerciseId).name)
  if (!a1 || !a2) throw new Error('day 1 should open with a superset A')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const card = await screen.findByRole('region', { name: a1 })
  expect(within(card).getByText(/Superset A1/)).toBeTruthy()
  fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
  await screen.findByText(/^A1 · Set 1 of/)

  fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
  await screen.findByText(/^A2 · Set 1 of/)
  expect(screen.queryByRole('timer')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
  await screen.findByText(/^A1 · Set 2 of/)
  await waitFor(() => {
    expect(screen.getByRole('timer')).toBeTruthy()
  })
})

test('a reload after A1 still goes to A2 (the flow is rebuilt from the logged sets)', async () => {
  const plan = await saveProfileAndPlan(
    makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
  )
  const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
  const [a1] = pair.map((s) => exercise(s.exerciseId).name)
  if (!a1) throw new Error('day 1 should open with a superset A')

  const first = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const card = await screen.findByRole('region', { name: a1 })
  fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
  await screen.findByText(/^A1 · Set 1 of/)
  fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
  await screen.findByText(/^A2 · Set 1 of/)

  first.unmount() // the app is killed: in-memory focus is gone
  render(<App />)
  expect(await screen.findByText(/^A2 · Set 1 of/)).toBeTruthy()
})

test(
  'both halves of a superset get their effort question, A1 first',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
    const [a1, a2] = pair.map((s) => exercise(s.exerciseId).name)
    if (!a1 || !a2) throw new Error('day 1 should open with a superset A')

    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // One set each, so the pair finishes in one round.
    for (const slot of pair) {
      const name = exercise(slot.exerciseId).name
      const card = await screen.findByRole('region', { name })
      for (let left = slot.sets; left > 1; left--) {
        fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
        await waitFor(() => {
          expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
        })
      }
    }
    const card = await screen.findByRole('region', { name: a1 })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^A1 · Set 1 of 1/)
    fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
    await screen.findByText(/^A2 · Set 1 of 1/)
    fireEvent.click(screen.getByRole('button', { name: /Set done/ }))

    // Two IndexedDB writes (set, rest) happen first: give them more than the 1 s default.
    const slow = { timeout: 5000 }
    const first = await screen.findByRole('group', { name: `How hard was ${a1}` }, slow)
    fireEvent.click(within(first).getByRole('button', { name: 'Sahi tha' }))
    expect(await screen.findByRole('group', { name: `How hard was ${a2}` }, slow)).toBeTruthy()
    // Screen readers were told the rest started.
    expect(screen.getByText(/^Rest \d+ seconds\./)).toBeTruthy()
  },
)

test('a double tap on "Set done" logs one set; a tap after the screen moves on is never lost', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const done = await screen.findByRole('button', { name: /Set done/ })
  fireEvent.click(done)
  fireEvent.click(done) // same screen state: a double tap
  // Let every queued write land (the rest timer starts after the set is saved), then count.
  await screen.findByRole('timer', {}, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 200))
  expect(await db.sets.count()).toBe(1)
  await screen.findByText(/Set 2 of/, {}, { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
  await waitFor(async () => {
    expect(await db.sets.count()).toBe(2)
  })
  await new Promise((r) => setTimeout(r, 200))
  expect(await db.sets.count()).toBe(2)
})

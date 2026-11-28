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

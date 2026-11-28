import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { db } from '../db/db.ts'
import {
  deleteAllData,
  finishSession,
  logSet,
  saveProfileAndPlan,
  startSession,
} from '../db/repo.ts'
import { App } from './App.tsx'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

test('a new user lands on the welcome screen', async () => {
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Chalo, shuru karein' })).toBeTruthy()
})

test('a returning user lands on Today with their next workout', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Namaste, Rutu' })).toBeTruthy()
  expect(await screen.findByRole('button', { name: 'Workout shuru karo' })).toBeTruthy()
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy()
})

test('finishing a workout always lands on its summary, never home (the live query can win the race)', async () => {
  const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const profile = makeProfile({ nickname: 'Rutu' })
  const s = await startSession({ plan, profile, units: 'metric' })
  const item = s.items[0]
  if (!item) throw new Error('empty session')
  await logSet(s, item, { kg: 20, reps: 8, sec: null, rir: null }, 'work')
  window.location.hash = '#/workout'
  render(<App />)
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  // The session ends without the finish button's navigation (e.g. it is still busy with the
  // plan update): /workout now has no active workout.
  await finishSession(s.id)
  await waitFor(
    () => {
      expect(window.location.hash).toBe(`#/summary/${s.id}`)
    },
    { timeout: 5000 },
  )
})

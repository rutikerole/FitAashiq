import { render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, saveProfileAndPlan } from '../../../db/repo.ts'

// A tab still running an old version after an update removed the Rishta chunk (ADR-016, -027).
vi.mock('../components/rishta/RishtaHome.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

test('if the Rishta chunk is gone, Home says so in its place and everything else works', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  expect(
    await screen.findByText(/Rishta meter abhi load nahi hua/, {}, { timeout: 5000 }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Workout shuru karo' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Namaste, Rutu' })).toBeTruthy()
})

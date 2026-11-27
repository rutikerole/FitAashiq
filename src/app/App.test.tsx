import { render, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { db } from '../db/db.ts'
import { deleteAllData, saveProfileAndPlan } from '../db/repo.ts'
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

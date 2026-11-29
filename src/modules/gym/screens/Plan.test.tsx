import { render, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

test('an early deload waits until the workout in progress is finished', async () => {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/plan'
  render(<App />)
  const deload = await screen.findByRole(
    'button',
    { name: 'Body ko break chahiye: deload now' },
    { timeout: 5000 },
  )
  expect((deload as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/Workout chal raha hai: finish karo/)).toBeTruthy()
})

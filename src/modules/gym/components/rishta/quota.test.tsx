// Storage that is full (QuotaExceededError on every write) while reads still work: old Safari
// private mode, or a phone out of space. Its own file: seen.ts keeps the failed writes in
// module memory for the page's life, which must not leak into the other Home tests.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../../app/App.tsx'
import { makeProfile } from '../../../../core/test/fixtures.ts'
import { db } from '../../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  saveProfileAndPlan,
  startSession,
} from '../../../../db/repo.ts'

const DAY = 86_400_000

beforeEach(async () => {
  await deleteAllData(db)
  localStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function seed(daysAgo: number) {
  const profile = makeProfile({ nickname: 'Rutu', age: 30 })
  const plan = await saveProfileAndPlan(profile)
  const at = Date.now() - daysAgo * DAY
  const s = await startSession({ plan, profile, units: 'metric' }, db, at)
  await db.sets.add({
    id: `${s.id}-0`,
    sessionId: s.id,
    exerciseId: 'barbell-bench-press',
    slotId: 'x',
    order: 0,
    kind: 'work',
    kg: 40,
    reps: 8,
    sec: null,
    rir: null,
    doneAt: at + 60_000,
  })
  await finishSession(s.id, db, at + 3_600_000)
}

test('full storage: the ceremony, once dismissed, stays gone and Home is usable', async () => {
  await seed(1)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  const view = render(<App />)
  const dialog = await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Haan, pakka!' }))
  await new Promise((r) => setTimeout(r, 400))
  expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
  // Back to Home later in the same page: still not shown again.
  view.unmount()
  render(<App />)
  await screen.findByRole('button', { name: /^Rishta · level/ }, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 400))
  expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
})

test('full storage: a letter put away stays away', async () => {
  await seed(10)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  const view = render(<App />)
  const ceremony = await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 })
  fireEvent.click(within(ceremony).getByRole('button', { name: 'Haan, pakka!' }))
  await screen.findByRole('button', { name: /Chitthi aayi hai/ }, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 400)) // past the ghost-tap guard
  fireEvent.click(screen.getByRole('button', { name: 'Chitthi hatao' }))
  await new Promise((r) => setTimeout(r, 100))
  expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
  view.unmount()
  render(<App />)
  await screen.findByRole('button', { name: /^Rishta · level/ }, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 400))
  expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
})

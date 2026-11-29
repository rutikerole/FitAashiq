import { render, screen, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

const BENCH = 'barbell-bench-press'

/** Finished sessions, one per entry, each with the given bench sets (kg × reps). */
async function seed(sessions: [number, number][][], age = 30) {
  const profile = makeProfile({ nickname: 'Rutu', age })
  const plan = await saveProfileAndPlan(profile)
  let at = Date.UTC(2026, 9, 1, 12)
  for (const sets of sessions) {
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      sets.map(([kg, reps], order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId: BENCH,
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg,
        reps,
        sec: null,
        rir: null,
        doneAt: at + order,
      })),
    )
    await finishSession(s.id, db, at + 3_600_000)
    at += 2 * 86_400_000
  }
}

test('a failed attempt saved as 0 reps is not the record', async () => {
  await seed([[[100, 5]], [[120, 0]]])
  window.location.hash = '#/progress'
  render(<App />)
  const row = (await screen.findByText('Barbell Bench Press', {}, { timeout: 5000 })).closest('a')
  if (!row) throw new Error('no record row')
  expect(within(row).getByText(/100 kg/)).toBeTruthy()
})

test('high-rep sessions switch the chart to heaviest weight, never mixing in raw kg', async () => {
  await seed([[[12, 12]], [[14, 10]]])
  window.location.hash = `#/progress/exercise/${BENCH}`
  render(<App />)
  expect(await screen.findByText('Heaviest weight per session', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.getByText('14 kg')).toBeTruthy() // not 18.7 (14 × 10 as an e1RM)
})

test('a session of only failed (0-rep) sets is left out of the chart, not plotted as zero', async () => {
  await seed([[[60, 5]], [[62.5, 5]], [[70, 0]]])
  window.location.hash = `#/progress/exercise/${BENCH}`
  render(<App />)
  expect(
    await screen.findByText('Best estimated 1RM per session', {}, { timeout: 5000 }),
  ).toBeTruthy()
  expect(screen.getByText('72.9 kg')).toBeTruthy() // 62.5 × 5, the best real session
})

test('a teen sees no estimated 1RM: records and the chart use real weights (ADR-010)', async () => {
  await seed([[[40, 8]], [[42.5, 8]]], 16)
  window.location.hash = '#/progress'
  const view = render(<App />)
  await screen.findByText('Barbell Bench Press', {}, { timeout: 5000 })
  expect(screen.queryByText(/e1RM/)).toBeNull()
  view.unmount()
  window.location.hash = `#/progress/exercise/${BENCH}`
  render(<App />)
  expect(await screen.findByText('Heaviest weight per session', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.queryByText(/1RM/)).toBeNull()
})

test('an old review keeps the records it had: an age edit to 18 adds no e1RM to a teen session', async () => {
  await seed([[[40, 8]], [[40, 9]]], 16)
  const { getProfile, rebuildPlan } = await import('../../../db/repo.ts')
  const teen = await getProfile()
  if (!teen) throw new Error('no profile')
  await rebuildPlan({ ...teen, age: 18 })
  const sessions = (await db.sessions.toArray()).sort((a, b) => a.startedAt - b.startedAt)
  window.location.hash = `#/progress/session/${sessions[1]?.id ?? ''}`
  render(<App />)
  await screen.findByText(/Barbell Bench Press/, {}, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 300))
  expect(screen.queryByText(/e1RM/)).toBeNull()
})

test('the exercise page demo can be paused (a looping animation, WCAG 2.2.2)', async () => {
  await seed([[[40, 8]]])
  window.location.hash = `#/progress/exercise/${BENCH}`
  render(<App />)
  const pause = await screen.findByRole('button', { name: 'Pause demo' }, { timeout: 5000 })
  pause.click()
  expect(await screen.findByRole('button', { name: 'Play demo' })).toBeTruthy()
})

test('reduced motion: the start/end demo fits the screen and offers no pause for nothing', async () => {
  await seed([[[40, 8]]])
  await db.settings.update('me', { motion: 'reduced' }) // More → Motion → Reduced
  try {
    window.location.hash = `#/progress/exercise/${BENCH}`
    render(<App />)
    const demo = await screen.findByRole(
      'img',
      { name: /Start and end positions/ },
      { timeout: 5000 },
    )
    expect(demo.getAttribute('width')).toBe('100%')
    expect(screen.queryByRole('button', { name: /Pause demo|Play demo/ })).toBeNull()
  } finally {
    delete document.documentElement.dataset.motion
  }
}, 15_000)

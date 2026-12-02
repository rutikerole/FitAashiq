// ADR-028: a set logged before last time's numbers have loaded still races them, so the
// "Naya tu jeeta" pill, the announcement and the row's tag always agree.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import * as repo from '../../../db/repo.ts'

// Holds the ghost read (last time's sets) until the test lets it through: a slow phone.
const gate = vi.hoisted(() => {
  const g: { open: Promise<void>; release: () => void } = {
    open: Promise.resolve(),
    release: () => undefined,
  }
  return g
})
vi.mock('../../../db/repo.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../db/repo.ts')>()
  return {
    ...actual,
    exerciseHistory: async (...args: Parameters<typeof actual.exerciseHistory>) => {
      await gate.open
      return actual.exerciseHistory(...args)
    },
  }
})

const DAY = 86_400_000

beforeEach(async () => {
  await repo.deleteAllData(db)
  window.location.hash = ''
})

test(
  'Set done tapped before the ghost loads still gets its pill and its announcement',
  { timeout: 30_000 },
  async () => {
    const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 1 })
    const plan = await repo.saveProfileAndPlan(profile)
    const at = Date.now() - 3 * DAY
    const s = await repo.startSession({ plan, profile, units: 'metric' }, db, at)
    const item = s.items[0]
    if (!item || exercise(item.exerciseId).load !== 'weight') throw new Error('fixture changed')
    await repo.logSet(s, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', db, at)
    await repo.finishSession(s.id, db, at + 3_600_000)
    const name = exercise(item.exerciseId).name

    gate.open = new Promise<void>((resolve) => {
      gate.release = resolve
    })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const done = await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    // Today's set: 40 × 9 (the target is last time's numbers or near them; set it exactly).
    const active = await repo.getActiveSession()
    if (!active) throw new Error('no session')
    const panel = document.getElementById('set-panel') as HTMLElement
    expect(within(panel).queryByText('Purana tu')).toBeNull() // not loaded yet
    for (const [which, value] of [
      ['Weight', 40],
      ['Reps', 9],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${which}: `) }))
      const pad = await screen.findByRole('dialog')
      for (const k of String(value)) fireEvent.click(within(pad).getByRole('button', { name: k }))
      fireEvent.click(within(pad).getByRole('button', { name: 'Done' }))
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull()
      })
    }
    fireEvent.click(done)
    await waitFor(async () => {
      expect(await db.sets.where('sessionId').equals(active.id).count()).toBe(1)
    })
    gate.release()
    // Once last time is known, the win is told everywhere: row, pill and announcement.
    const card = screen.getByRole('region', { name })
    expect(
      await within(card).findByRole(
        'button',
        { name: /set 1 done, tap to edit\. Naya tu jeeta/ },
        { timeout: 5000 },
      ),
    ).toBeTruthy()
    expect(await screen.findByText('Naya tu jeeta', {}, { timeout: 2000 })).toBeTruthy()
    expect(screen.getByText(/Naya tu jeeta: \+1 rep vs last time\./)).toBeTruthy()
  },
)

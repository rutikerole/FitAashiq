// The two ways into the duel card (ADR-035): a button on the exercise page, hidden when there is no
// honest duel, and an optional row on the Summary for a lift that beat itself from 6+ months ago.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { makeProfile } from '../../core/test/fixtures.ts'
import type { Profile } from '../../core/types.ts'
import type { DuelCardInput } from './duelCard.ts'

const renderDuel = vi.fn<(canvas: HTMLCanvasElement, input: DuelCardInput) => Promise<void>>()
vi.mock('./duelDraw.ts', () => ({
  renderDuel: (c: HTMLCanvasElement, i: DuelCardInput) => renderDuel(c, i),
}))

const { App } = await import('../../app/App.tsx')
const { db } = await import('../../db/db.ts')
const { deleteAllData, finishSession, saveProfileAndPlan, startSession } =
  await import('../../db/repo.ts')
const { readSummaryDuel } = await import('./summaryDuel.ts')

const BENCH = 'barbell-bench-press'
const CURL = 'barbell-curl'
type Lift = [exerciseId: string, kg: number, reps: number]
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 7).getTime()

beforeEach(async () => {
  await deleteAllData(db)
  renderDuel.mockReset().mockResolvedValue(undefined)
  window.location.hash = ''
})

/** Finished sessions at the given times, each with the given working sets (as Progress.test). */
async function seedAt(sessions: { at: number; sets: Lift[] }[], profile: Partial<Profile> = {}) {
  const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', ...profile }))
  await db.settings.update('me', { motion: 'reduced' })
  const ids: string[] = []
  for (const { at: when, sets } of sessions) {
    const s = await startSession({ plan, profile: makeProfile(profile), units: 'metric' }, db, when)
    await db.sets.bulkAdd(
      sets.map(([exerciseId, kg, reps], order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId,
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg,
        reps,
        sec: null,
        rir: null,
        doneAt: when + order,
      })),
    )
    await finishSession(s.id, db, when + 3_600_000)
    ids.push(s.id)
  }
  return ids
}

const open = async (hash: string) => {
  window.location.hash = hash
  render(<App />)
  await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
}

describe('the exercise page', () => {
  test('offers the duel card when a session 3+ months older exists, and opens it', async () => {
    await seedAt([
      { at: at(2025, 12, 2), sets: [[BENCH, 60, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 75, 8]] },
    ])
    await open(`#/progress/exercise/${BENCH}`)
    const button = await screen.findByRole('button', { name: 'Duel card banao' }, { timeout: 5000 })
    fireEvent.click(button)
    expect(await screen.findByRole('heading', { name: 'Duel card' })).toBeTruthy()
    await waitFor(() => {
      expect(renderDuel).toHaveBeenCalled()
    })
    const input = renderDuel.mock.calls[0]?.[1]
    expect(input?.text).toMatchObject({
      percent: '+25%',
      word: 'stronger',
      weekday: 'same Tuesday',
    })
  })

  test('no honest duel (nothing 3 months older): no button', async () => {
    await seedAt([
      { at: at(2026, 9, 15), sets: [[BENCH, 60, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 75, 8]] },
    ])
    await open(`#/progress/exercise/${BENCH}`)
    await screen.findByText('Best estimated 1RM per session', {}, { timeout: 5000 })
    expect(screen.queryByRole('button', { name: 'Duel card banao' })).toBeNull()
  })
})

describe('the Summary', () => {
  test('a lift that beat itself from 6+ months back gets the row; it opens the card', async () => {
    const [, today] = await seedAt([
      { at: at(2026, 5, 20), sets: [[BENCH, 60, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 75, 8]] },
    ])
    await open(`#/summary/${today ?? ''}`)
    expect(
      await screen.findByText(/stronger than 20 May 2026 wala tu/, {}, { timeout: 5000 }),
    ).toBeTruthy()
    expect(screen.getByText('+25%')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Duel card banao' }))
    expect(await screen.findByRole('heading', { name: 'Duel card' })).toBeTruthy()
  })

  test('no row when the older session is under 6 months back', async () => {
    const [, today] = await seedAt([
      { at: at(2026, 7, 1), sets: [[BENCH, 60, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 75, 8]] },
    ])
    await open(`#/summary/${today ?? ''}`)
    await screen.findByText('Exercises', {}, { timeout: 5000 })
    // The read is async: give it the time the passing case needs, then check.
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('button', { name: 'Duel card banao' })).toBeNull()
  })

  test('no row for a loss: the Summary never offers a step back as a card', async () => {
    const [, today] = await seedAt([
      { at: at(2025, 12, 2), sets: [[BENCH, 80, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 70, 8]] },
    ])
    await open(`#/summary/${today ?? ''}`)
    await screen.findByText('Exercises', {}, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('button', { name: 'Duel card banao' })).toBeNull()
  })
})

describe('readSummaryDuel', () => {
  test('picks among the session lifts as the records wall ranks; under-18s get no estimate', async () => {
    const [, today] = await seedAt(
      [
        {
          at: at(2025, 12, 2),
          sets: [
            [CURL, 20, 8],
            [BENCH, 60, 8],
          ],
        },
        {
          at: at(2026, 12, 1),
          sets: [
            [CURL, 30, 8],
            [BENCH, 66, 8],
          ],
        },
      ],
      { age: 16 },
    )
    const pick = await readSummaryDuel(today ?? '', false)
    // The curl gained more (+50%), but the compound bench ranks first; age 16: heaviest weight.
    expect(pick?.exerciseId).toBe(BENCH)
    expect(pick?.duel).toMatchObject({ metric: 'kg', gain: 10 })
  })

  test('"now" is the session being summarised, also when it is not the latest', async () => {
    const [, mid] = await seedAt([
      { at: at(2025, 1, 10), sets: [[BENCH, 50, 8]] },
      { at: at(2026, 1, 9), sets: [[BENCH, 65, 8]] },
      { at: at(2026, 12, 1), sets: [[BENCH, 80, 8]] },
    ])
    const pick = await readSummaryDuel(mid ?? '', false)
    expect(pick?.duel.now.sessionId).toBe(mid)
    expect(pick?.duel.gain).toBe(30)
  })

  test('an unfinished or unknown session offers nothing', async () => {
    expect(await readSummaryDuel('nope', false)).toBeNull()
    const plan = await saveProfileAndPlan(makeProfile({}))
    const s = await startSession({ plan, profile: makeProfile({}), units: 'metric' }, db)
    expect(await readSummaryDuel(s.id, false)).toBeNull()
  })
})

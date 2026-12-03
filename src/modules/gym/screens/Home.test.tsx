import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import type { StreakState } from '../../../core/stats/streak.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  logBodyweight,
  saveProfileAndPlan,
  startSession,
} from '../../../db/repo.ts'
import { SEEN_KEY } from '../components/rishta/seen.ts'
import { StreakBadge } from '../components/StreakBadge.tsx'

// Home's order and its quiet states (critique #1, ADR-027): hero, Rishta, letter, this week;
// no zeros for a new user; body weight only once logged.

const DAY = 86_400_000

beforeEach(async () => {
  await deleteAllData(db)
  localStorage.clear()
  window.location.hash = ''
})

/** Finished workouts `daysAgo` each, with three bench sets (so a waiting chest can write). */
async function seed(daysAgo: number[]) {
  const profile = makeProfile({ nickname: 'Rutu', age: 30 })
  const plan = await saveProfileAndPlan(profile)
  for (const d of daysAgo) {
    const at = Date.now() - d * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      [0, 1, 2].map((order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId: 'barbell-bench-press',
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg: 40,
        reps: 8,
        sec: null,
        rir: null,
        doneAt: at + 60_000 * (order + 1),
      })),
    )
    await finishSession(s.id, db, at + 3_600_000)
  }
  // Every level's ceremony already seen: it is not what these tests are about.
  const first = await db.sessions.orderBy('startedAt').first()
  localStorage.setItem(SEEN_KEY, JSON.stringify({ level: 7, since: first?.startedAt ?? null }))
}

const meter = () => screen.findByRole('button', { name: /^Rishta · level/ }, { timeout: 5000 })
const before = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('a new user', () => {
  test('no streak zero, no empty map, no body-weight card: one quiet row for the week', async () => {
    await seed([])
    render(<App />)
    await meter()
    const row = await screen.findByText(/Is hafte ki pehli date baaki hai/)
    expect(row.textContent).toContain('0/3 sessions') // said to screen readers, not drawn
    expect(screen.queryByRole('img', { name: /^Streak/ })).toBeNull()
    expect(screen.queryByRole('img', { name: 'Muscles trained this week' })).toBeNull()
    expect(screen.queryByText('Is hafte ka pyaar')).toBeNull()
    expect(screen.queryByText('Body weight')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Log' })).toBeNull()
  })
})

describe('with workouts', () => {
  test(
    'the order is today, the Rishta card, the letter, then this week',
    { timeout: 15_000 },
    async () => {
      await seed([10]) // a muscle waited 10 days: it writes
      render(<App />)
      const start = await screen.findByRole('button', { name: 'Workout shuru karo' })
      const rishta = await meter()
      const letter = await screen.findByRole(
        'button',
        { name: /Chitthi aayi hai/ },
        { timeout: 5000 },
      )
      const week = screen.getByText(/Is hafte ki pehli date baaki hai/)
      expect(before(start, rishta)).toBe(true)
      expect(before(rishta, letter)).toBe(true)
      expect(before(letter, week)).toBe(true)
    },
  )

  test('a session this week: the count and the map', async () => {
    await seed([0])
    render(<App />)
    await meter()
    expect(await screen.findByText('Is hafte ka pyaar')).toBeTruthy()
    expect(screen.getByText(/\/3 sessions/).textContent).toBe('1/3 sessions')
    expect(screen.getByRole('img', { name: 'Muscles trained this week' })).toBeTruthy()
    expect(screen.queryByText(/Is hafte ki pehli date baaki hai/)).toBeNull()
  })

  test('body weight joins Home once a weight is logged', async () => {
    await seed([0])
    await logBodyweight(72.4)
    render(<App />)
    await meter()
    expect(await screen.findByText('Body weight')).toBeTruthy()
    expect(screen.getByText('72.4 kg')).toBeTruthy()
  })
})

describe('the streak pill', () => {
  const state = (current: number, best: number): StreakState => ({
    current,
    best,
    thisWeek: { done: 0, goal: 3, kept: false },
    brokeLastWeek: false,
    daysSinceLast: 3,
  })

  test('between streaks it shows the best run, with no flame', () => {
    const { container } = render(<StreakBadge streak={state(0, 12)} />)
    const pill = screen.getByRole('img', { name: 'Streak: 0 weeks. Best 12.' })
    expect(pill.textContent).toBe('Best12hafte')
    expect(container.querySelector('svg')).toBeNull()
  })

  test('one week is "hafta"', () => {
    render(<StreakBadge streak={state(0, 1)} />)
    expect(screen.getByRole('img').textContent).toBe('Best1hafta')
  })

  test('never a kept week: nothing at all', () => {
    const { container } = render(<StreakBadge streak={state(0, 0)} />)
    expect(container.innerHTML).toBe('')
  })

  test('on a streak: the flame and the weeks', () => {
    const { container } = render(<StreakBadge streak={state(3, 5)} />)
    const pill = screen.getByRole('img', { name: 'Streak: 3 weeks. Best 5.' })
    expect(within(pill).getByText('3')).toBeTruthy()
    expect(container.querySelector('svg')).not.toBeNull()
  })
})

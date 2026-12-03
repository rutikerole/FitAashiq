import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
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
import { currentEntrance, ENTRANCE_KEPT_MS, entranceDone, navigate } from './router.ts'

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

describe('screen entrances (ADR-031)', () => {
  const stage = () => {
    const el = document.querySelector<HTMLElement>('.stage')
    if (!el) throw new Error('no screen wrapper')
    return el
  }

  beforeEach(() => {
    entranceDone(currentEntrance().seq) // the last test's entrance is long over (the first launch: router.test.ts)
  })

  test('the incoming screen slides in, live at once; a screen already in does not', async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
    window.history.replaceState(null, '', '#/')
    render(<App />)
    await screen.findByRole('heading', { name: 'Namaste, Rutu' })
    expect(stage().dataset.nav).toBeUndefined()
    const home = stage()

    fireEvent.click(screen.getByRole('link', { name: 'Progress' }))
    // The new screen is rendered (no held outgoing screen), in a fresh wrapper marked with how it
    // arrived. Nothing lies over it: it is the live screen.
    await waitFor(() => {
      expect(stage()).not.toBe(home)
    })
    expect(stage().dataset.nav).toBe('tab-fwd')
    expect(screen.queryByRole('heading', { name: 'Namaste, Rutu' })).toBeNull()
    expect(getComputedStyle(stage()).pointerEvents).not.toBe('none')

    // A screen's own animation ending, bubbling up, is not the entrance ending.
    const inner = stage().firstElementChild
    inner?.dispatchEvent(new Event('animationend', { bubbles: true }))
    expect(stage().dataset.nav).toBe('tab-fwd')
    stage().dispatchEvent(new Event('animationend', { bubbles: true }))
    expect(stage().dataset.nav).toBeUndefined() // no transform outlives the entrance
  })

  test('a going-back navigation enters from the other side', async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
    window.history.replaceState(null, '', '#/plan')
    render(<App />)
    await screen.findByRole('heading', { name: 'Tumhara plan', level: 1 })
    fireEvent.click(screen.getByRole('link', { name: 'Aaj' }))
    await screen.findByRole('heading', { name: 'Namaste, Rutu' })
    expect(stage().dataset.nav).toBe('tab-back')
  })

  test('a screen that appears without a navigation (the first plan) does not slide in', async () => {
    window.history.replaceState(null, '', '#/')
    render(<App />)
    await screen.findByRole('button', { name: 'Chalo, shuru karein' })
    // A navigation while onboarding shows on every path: no screen wrapper takes its entrance.
    act(() => {
      navigate('/progress')
    })
    await new Promise((r) => setTimeout(r, ENTRANCE_KEPT_MS + 50))
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
    await screen.findByRole('heading', { name: 'Progress', level: 1 }, { timeout: 5000 })
    expect(stage().dataset.nav).toBeUndefined()
  })
})

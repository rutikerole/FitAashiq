// `fa:rest-open` (ADR-028 §7: which rest the logger was opened for) ends with its workout, from
// whichever screen ends it, and only once it has really ended (review pass 86). Through the real
// app and a real (fake-indexeddb) database.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import Dexie from 'dexie'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  logSet,
  saveProfileAndPlan,
  setRest,
  startSession,
} from '../../../db/repo.ts'
import { REST_OPEN_KEY } from '../components/workout/rest.ts'

beforeEach(async () => {
  await deleteAllData(db)
  localStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  vi.restoreAllMocks()
})

const HOUR = 3_600_000

/** A workout with one set logged `ago` ms ago, its logger kept open for a rest. */
async function running(ago: number) {
  const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
  const plan = await saveProfileAndPlan(profile)
  const at = Date.now() - ago
  const s = await startSession({ plan, profile, units: 'metric' }, db, at - 60_000)
  const item = s.items[0]
  if (!item) throw new Error('empty day')
  await logSet(s, item, { kg: 20, reps: 8, sec: null, rir: null }, 'work', db, at)
  // The rest's start is its set's time.
  localStorage.setItem(REST_OPEN_KEY, `${s.id}:${String(at)}`)
  return s.id
}
const status = async (id: string) => (await db.sessions.get(id))?.status

test('Home’s "Purana hai: finish it" forgets the kept-open rest', { timeout: 30_000 }, async () => {
  const id = await running(7 * HOUR) // stale: the stale finish is offered
  window.location.hash = '#/'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Purana hai/ }, { timeout: 5000 }))
  await waitFor(async () => {
    expect(await status(id)).toBe('done')
  })
  await waitFor(() => {
    expect(localStorage.getItem(REST_OPEN_KEY)).toBeNull()
  })
})

test('Home’s discard forgets the kept-open rest', { timeout: 30_000 }, async () => {
  const id = await running(60_000)
  window.location.hash = '#/'
  render(<App />)
  fireEvent.click(
    await screen.findByRole('button', { name: /Discard this workout/ }, { timeout: 5000 }),
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Haan, discard' }))
  await waitFor(async () => {
    expect(await db.sessions.get(id)).toBeUndefined()
  })
  await waitFor(() => {
    expect(localStorage.getItem(REST_OPEN_KEY)).toBeNull()
  })
})

test(
  'a finish that fails keeps the kept-open rest: the workout (and its open logger) goes on',
  { timeout: 30_000 },
  async () => {
    const id = await running(30_000)
    await setRest(id, Date.now() + 90_000)
    const kept = localStorage.getItem(REST_OPEN_KEY)
    // The finish's write fails once; every other write works.
    const update = db.sessions.update.bind(db.sessions)
    vi.spyOn(db.sessions, 'update').mockImplementation((key, changes) => {
      if (typeof changes === 'object' && 'status' in changes && changes.status === 'done')
        return Dexie.Promise.reject(new Error('disk full'))
      return update(key, changes)
    })
    window.location.hash = '#/workout'
    render(<App />)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    const tap = async (name: RegExp) => {
      const b = await screen.findByRole('button', { name })
      await waitFor(() => {
        expect(b.getAttribute('aria-disabled')).not.toBe('true')
      })
      fireEvent.click(b)
    }
    await tap(/^Finish$/)
    await tap(/Haan, finish karo/)
    await screen.findByText(/Workout save nahi hua \(disk full\)/, undefined, { timeout: 5000 })
    expect(await status(id)).toBe('active')
    expect(localStorage.getItem(REST_OPEN_KEY)).toBe(kept)
  },
)

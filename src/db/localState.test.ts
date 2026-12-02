import { beforeEach, expect, test, vi } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { forgetLocalState, readLocal, writeLocal } from '../platform/localState.ts'
import { exportData, importBackup } from './backup.ts'
import { db } from './db.ts'
import { deleteAllData, finishSession, logSet, saveProfileAndPlan, startSession } from './repo.ts'

const KEPT = 'fa:letter-2026-11-30:shown'
const letter = JSON.stringify({ id: 'record-01', from: 'chest', exercise: 'Bench Press' })

beforeEach(async () => {
  localStorage.clear()
  forgetLocalState()
  await deleteAllData(db)
})

test('"Delete all data" forgets every fa: key: no letter or ceremony outlives its history (pass 77)', async () => {
  writeLocal(KEPT, letter)
  writeLocal('fa:rishta-seen', JSON.stringify({ level: 3, since: 1 }))
  localStorage.setItem('someone-else', 'kept') // not ours: never touched
  await deleteAllData(db)
  expect(readLocal(KEPT)).toBeNull()
  expect(readLocal('fa:rishta-seen')).toBeNull()
  expect(localStorage.getItem('someone-else')).toBe('kept')
})

test('a value only remembered in memory (storage full) is forgotten too', async () => {
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  writeLocal(KEPT, letter)
  expect(readLocal(KEPT)).toBe(letter)
  full.mockRestore()
  await deleteAllData(db)
  expect(readLocal(KEPT)).toBeNull()
})

/** A history with one finished workout, exported: its first workout is what identifies it. */
async function backupWithAWorkout(at: number): Promise<string> {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const s = await startSession({ plan, profile, units: 'metric' }, db, at)
  const item = s.items[0]
  if (!item) throw new Error('empty workout')
  await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', db, at + 60_000)
  await finishSession(s.id, db, at + 120_000)
  return JSON.stringify(await exportData(db))
}

test('importing another history forgets the old one’s letter and ceremony state', async () => {
  const text = await backupWithAWorkout(Date.UTC(2026, 10, 2, 6))
  await deleteAllData(db)
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' })) // a different, newer history
  writeLocal(KEPT, letter)
  const result = await importBackup(text, db)
  expect(result.ok).toBe(true)
  expect(readLocal(KEPT)).toBeNull()
})

test('restoring your own backup keeps the ceremony seen and the letter put away (pass 79)', async () => {
  const text = await backupWithAWorkout(Date.UTC(2026, 10, 2, 6))
  writeLocal(KEPT, letter)
  writeLocal('fa:rishta-seen', JSON.stringify({ level: 4, since: Date.UTC(2026, 10, 2, 6) }))
  const result = await importBackup(text, db)
  expect(result.ok).toBe(true)
  expect(readLocal(KEPT)).toBe(letter)
  expect(readLocal('fa:rishta-seen')).not.toBeNull()
})

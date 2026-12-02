import { beforeEach, expect, test, vi } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { forgetLocalState, readLocal, writeLocal } from '../platform/localState.ts'
import { exportData, importBackup } from './backup.ts'
import { db } from './db.ts'
import { deleteAllData, saveProfileAndPlan } from './repo.ts'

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

test('importing a backup forgets the old history’s letter and ceremony state', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const text = JSON.stringify(await exportData(db))
  writeLocal(KEPT, letter)
  const result = await importBackup(text, db)
  expect(result.ok).toBe(true)
  expect(readLocal(KEPT)).toBeNull()
})

import { afterEach, expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, importBackup } from './backup.ts'
import { openDb, type AppDB } from './db.ts'
import { saveProfileAndPlan } from './repo.ts'

const dbs: AppDB[] = []
let n = 0
const fresh = () => {
  const d = openDb(`text-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})
const T0 = Date.UTC(2026, 10, 2, 12)

test('a backup that passes its check restores, even with letters that grow under NFC', async () => {
  const a = fresh()
  // Saved before nicknames were normalised on input: 30 precomposed nukta letters.
  await saveProfileAndPlan(makeProfile({ nickname: 'क़'.repeat(30) }), a, T0)
  const checked = await exportChecked(a, T0)
  expect(checked.ok).toBe(true)
  if (!checked.ok) return
  const b = fresh()
  const r = await importBackup(JSON.stringify(checked.data), b)
  expect(r.ok ? 'ok' : r).toBe('ok')
  expect((await b.profile.get('me'))?.nickname).toBe('क़'.repeat(15))
})

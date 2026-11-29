import { afterEach, expect, test } from 'vitest'
import { addDays, dayKey, parseDayKey, weekKey } from '../core/dates.ts'
import { cleanNickname } from '../core/text.ts'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, exportData, importBackup } from './backup.ts'
import { openDb, weekOf, type AppDB } from './db.ts'
import { pauseBlockedWeeks, pauseWeek, saveProfileAndPlan } from './repo.ts'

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

test('an import with impossible dates, or a week flag that is not a week start, is refused', async () => {
  const a = fresh()
  await saveProfileAndPlan(makeProfile({}), a, T0)
  const file = await exportData(a, T0)
  const monday = weekKey(T0)
  const withData = (patch: Record<string, unknown>) =>
    JSON.stringify({ ...file, data: { ...file.data, ...patch } })
  const ok = await importBackup(
    withData({ weekFlags: [{ week: monday, reason: 'sick' }] }),
    fresh(),
  )
  expect(ok.ok).toBe(true)
  for (const bad of [
    { weekFlags: [{ week: '2024-99-99', reason: 'sick' }] },
    { weekFlags: [{ week: dayKey(addDays(parseDayKey(monday), 2)), reason: 'sick' }] }, // a Wednesday
    { bodyweights: [{ date: '2024-02-30', kg: 70, at: T0 }] },
  ])
    expect((await importBackup(withData(bad), fresh())).ok).toBe(false)
})

test('invisible direction marks and line separators never reach a stored nickname', () => {
  expect(cleanNickname('‎Rutu‏ ')).toBe('Rutu')
  expect(cleanNickname('Ru؜tu')).toBe('Rutu')
})

test("a pause written in the old (v1) shape by an old tab is read and exported in today's shape", async () => {
  const a = fresh()
  await saveProfileAndPlan(makeProfile({}), a, T0)
  // An old tab, still on v1 code after another tab upgraded the database, writes a timestamp key.
  await a.table<{ week: number; reason: string }>('weekFlags').put({ week: T0, reason: 'sick' })
  expect((await a.weekFlags.toArray()).map(weekOf)).toEqual([weekKey(T0)])
  const checked = await exportChecked(a, T0)
  expect(checked.ok).toBe(true)
  if (checked.ok)
    expect(checked.data.data.weekFlags).toEqual([{ week: weekKey(T0), reason: 'sick' }])
})

test('a week an old tab paused in the v1 shape is one pause, not two: chosen, kept, exported once', async () => {
  const a = fresh()
  await saveProfileAndPlan(makeProfile({}), a, T0)
  const old = a.table<{ week: number | string; reason: string }>('weekFlags')
  await old.put({ week: T0, reason: 'travel' }) // an old tab, after the upgrade
  // The automatic pause of blocked weeks keeps the person's own reason.
  await pauseBlockedWeeks(T0, a, T0)
  expect((await a.weekFlags.toArray()).map((f) => [weekOf(f), f.reason])).toEqual([
    [weekKey(T0), 'travel'],
  ])
  // A new choice for that week replaces it rather than sitting beside it.
  await pauseWeek('injured', a, T0)
  expect((await a.weekFlags.toArray()).map((f) => [weekOf(f), f.reason])).toEqual([
    [weekKey(T0), 'injured'],
  ])
  // And even with both rows present, the export lists the week once, today's row winning.
  await old.put({ week: T0, reason: 'travel' })
  const checked = await exportChecked(a, T0)
  if (!checked.ok) throw new Error('export failed')
  expect(checked.data.data.weekFlags).toEqual([{ week: weekKey(T0), reason: 'injured' }])
})

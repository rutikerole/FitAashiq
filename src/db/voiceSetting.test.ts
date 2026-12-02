// The voice-coach setting (ADR-028) lives in the settings row: off by default, independent of
// the chime, and carried by backups both ways. Backups and rows from before it still work.
import { afterEach, expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, exportData, importBackup } from './backup.ts'
import { DEFAULT_SETTINGS, openDb, type AppDB } from './db.ts'
import { getSettings, saveProfileAndPlan, updateSettings } from './repo.ts'

let n = 0
const dbs: AppDB[] = []
function fresh(): AppDB {
  const d = openDb(`voice-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})
const T0 = Date.UTC(2026, 11, 1, 12)

async function seeded() {
  const d = fresh()
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }), d, T0)
  return d
}

test('the voice coach is off by default and separate from the chime', async () => {
  expect(DEFAULT_SETTINGS.voice).toBe(false)
  const d = await seeded()
  expect((await getSettings(d)).voice).toBe(false)
  await updateSettings({ voice: true }, d)
  expect(await getSettings(d)).toMatchObject({ voice: true, sound: false })
  await updateSettings({ sound: true }, d)
  await updateSettings({ sound: false }, d)
  expect((await getSettings(d)).voice).toBe(true)
})

test('a backup carries the voice setting both ways', async () => {
  for (const voice of [true, false]) {
    const source = await seeded()
    await updateSettings({ voice }, source)
    const target = fresh()
    expect((await importBackup(JSON.stringify(await exportData(source, T0)), target)).ok).toBe(true)
    expect((await getSettings(target)).voice).toBe(voice)
  }
})

test('a backup from before the voice coach imports, and the coach stays off', async () => {
  const source = await seeded()
  const file = await exportData(source, T0)
  const { voice: _gone, ...oldSettings } = file.data.settings ?? DEFAULT_SETTINGS
  const old = { ...file, data: { ...file.data, settings: oldSettings } }
  expect(JSON.stringify(old)).not.toContain('"voice"')
  const target = fresh()
  expect(await importBackup(JSON.stringify(old), target)).toMatchObject({ ok: true })
  expect((await getSettings(target)).voice).toBeUndefined() // read as off (`voice === true`)
})

test('a settings row saved before the voice coach still exports a backup that passes its check', async () => {
  const d = await seeded()
  const { voice: _gone, ...row } = await getSettings(d)
  await d.settings.put(row)
  const checked = await exportChecked(d, T0)
  expect(checked.ok).toBe(true)
})

test('a voice setting that is not a yes or no is refused', async () => {
  const source = await seeded()
  const file = await exportData(source, T0)
  const bad = { ...file, data: { ...file.data, settings: { ...file.data.settings, voice: 'yes' } } }
  const target = fresh()
  expect(await importBackup(JSON.stringify(bad), target)).toMatchObject({
    ok: false,
    reason: 'invalid',
  })
})

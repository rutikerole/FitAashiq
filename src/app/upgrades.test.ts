import Dexie from 'dexie'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db.ts'
import * as pwa from '../platform/pwaStore.ts'
import { reloadOnUpgrade } from './upgrades.ts'

test('an upgrade of the database by a newer version in another tab asks this tab to reload', async () => {
  const request = vi.spyOn(pwa, 'requestReload').mockImplementation(() => undefined)
  const name = `upgrade-${String(Date.now())}`
  const old = openDb(name)
  reloadOnUpgrade(old)
  await old.open()
  // Another tab opens the same database at a newer version.
  const newer = new Dexie(name)
  newer.version(old.verno + 1).stores({})
  await newer.open()
  expect(request).toHaveBeenCalledTimes(1)
  newer.close()
  await Dexie.delete(name)
  request.mockRestore()
})

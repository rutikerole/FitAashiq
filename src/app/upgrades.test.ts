import Dexie from 'dexie'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db.ts'
import * as pwa from '../platform/pwaStore.ts'
import { reloadOnTakeover, reloadOnUpgrade } from './upgrades.ts'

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

test('a new version taking over this tab marks a reload, even if the library missed it; a first install does not', () => {
  const request = vi.spyOn(pwa, 'requestReload').mockImplementation(() => undefined)
  const fake = (controller: object | null) => {
    const target = new EventTarget() as EventTarget & { controller: object | null }
    target.controller = controller
    return target as unknown as ServiceWorkerContainer
  }
  const firstVisit = fake(null)
  reloadOnTakeover(firstVisit)
  firstVisit.dispatchEvent(new Event('controllerchange')) // the first install claims the page
  expect(request).not.toHaveBeenCalled()
  firstVisit.dispatchEvent(new Event('controllerchange')) // then a real update takes over
  expect(request).toHaveBeenCalledTimes(1)
  const installed = fake({})
  reloadOnTakeover(installed)
  installed.dispatchEvent(new Event('controllerchange'))
  expect(request).toHaveBeenCalledTimes(2)
  request.mockRestore()
})

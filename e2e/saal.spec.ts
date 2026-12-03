import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { expectClean, guard, humanPace, onboard, quickWorkout } from './helpers.ts'

test.beforeEach(({ page }) => {
  humanPace(page)
})

/**
 * Copies the one finished workout `times` times, every `every` days back from it: a long history
 * without logging it set by set. Written straight to IndexedDB, as an import would.
 */
async function backfill(page: import('@playwright/test').Page, times: number, every: number) {
  await page.evaluate(
    ({ times, every }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('fitaashiq')
        req.onerror = () => {
          reject(req.error ?? new Error('open'))
        }
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction(['sessions', 'sets'], 'readwrite')
          const sessions = tx.objectStore('sessions')
          const sets = tx.objectStore('sets')
          const all = sessions.getAll()
          all.onsuccess = () => {
            const done = (
              all.result as { id: string; status: string; startedAt: number; endedAt: number }[]
            ).find((s) => s.status === 'done')
            if (!done) {
              reject(new Error('no finished workout'))
              return
            }
            const own = sets.index('sessionId').getAll(done.id)
            own.onsuccess = () => {
              for (let i = 1; i <= times; i++) {
                const shift = i * every * 86_400_000
                const id = `${done.id}-copy-${String(i)}`
                sessions.put({
                  ...done,
                  id,
                  startedAt: done.startedAt - shift,
                  endedAt: done.endedAt - shift,
                })
                for (const s of own.result as { id: string; doneAt: number }[])
                  sets.put({
                    ...s,
                    id: `${s.id}-copy-${String(i)}`,
                    sessionId: id,
                    doneAt: s.doneAt - shift,
                  })
              }
            }
          }
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => {
            reject(tx.error ?? new Error('tx'))
          }
        }
      }),
    { times, every },
  )
}

test('a new love story is a teaser; a long one is a story whose cards download as 1080×1920 PNGs under the CSP', async ({
  page,
}) => {
  const g = guard(page)
  const assets: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/assets/')) assets.push(r.url())
  })
  await onboard(page)
  await quickWorkout(page, 2)

  // One workout: Progress offers the story, and the story says it has only just begun.
  await page.goto('/#/progress')
  const row = page.getByRole('link', { name: /Saal bhar ka ishq/ })
  await expect(row).toContainText('Abhi kahaani shuru hui hai')
  expect(assets.some((u) => /\/Saal-/.test(u))).toBe(false) // a lazy screen
  await row.click()
  await expect(page.getByText('Abhi kahaani shuru hui hai').first()).toBeVisible()
  await expect(page.locator('[data-card]')).toHaveCount(0)

  // Ninety workouts over nine months: the story.
  await backfill(page, 90, 3)
  await page.goto('/#/progress')
  await page.reload()
  await expect(page.getByRole('link', { name: /Saal bhar ka ishq/ })).toContainText('Naya')
  await page.getByRole('link', { name: /Saal bhar ka ishq/ }).click()
  const card = page.locator('[data-card]')
  await expect(card).toHaveAttribute('aria-label', /^Card 1 of \d+$/)
  await page.keyboard.press('ArrowRight')
  await expect(card).toHaveAttribute('data-card', 'calendar')
  await page.getByRole('button', { name: 'Agla card' }).click()
  await expect(card).toHaveAttribute('data-card', 'kg')
  await expect(page.getByText('Rutu')).toHaveCount(0)
  expect(assets.some((u) => u.includes('SaalCardSheet'))).toBe(false) // loaded only on Share

  await page.getByRole('button', { name: 'Yeh card share karo' }).click()
  const sheet = page.getByRole('dialog', { name: 'Saal ka card' })
  await expect(sheet.getByRole('status')).toHaveText(/1080 × 1920 PNG/, { timeout: 15_000 })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: 'PNG download karo' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^fitaashiq-saal-rolling-\d{4}-\d{2}-\d{2}-kg\.png$/)
  const png = readFileSync(await download.path())
  expect([...png.subarray(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG')
  expect(png.readUInt32BE(16)).toBe(1080)
  expect(png.readUInt32BE(20)).toBe(1920)
  expectClean(g)
})

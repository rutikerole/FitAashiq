import { expect, test } from '@playwright/test'
import { expectClean, guard, onboard, quickWorkout, sheetSettled, humanPace } from './helpers.ts'

test.beforeEach(({ page }) => {
  humanPace(page)
})

test('first run: onboarding → plan → why → swap → workout → summary → progress, offline-ready', async ({
  page,
  context,
}) => {
  const g = guard(page)
  await onboard(page)

  // Plan reveal → why
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Full body')
  await page.getByRole('button', { name: 'Kyun yeh plan?' }).click()
  await expect(page.getByRole('heading', { name: 'Why this plan' })).toBeVisible()
  await expect(page.getByText('Double progression')).toBeVisible()
  await page.goBack()

  // Exercises chuno: swap the first slot from the region's alternatives
  await page.getByRole('button', { name: 'Exercises chuno' }).click()
  await expect(page.getByRole('heading', { name: 'Tumhara plan' })).toBeVisible()
  const firstSlot = page.locator('main ul li button').first()
  await firstSlot.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Every option here trains the same region')).toBeVisible()
  await sheetSettled(page)
  const option = sheet.locator('ul li button:not([aria-current])').first()
  const chosen = (await option.locator('span span').first().textContent()) ?? ''
  await option.click()
  await expect(page.locator('main ul li button').first()).toContainText(chosen)
  // The swap's toast is text only: taps pass through it to the controls underneath.
  const toast = page.locator('[role="status"] > div').first()
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')

  // Home → start → log two sets → finish
  await page.getByRole('link', { name: 'Aaj' }).click()
  await expect(page.getByRole('heading', { name: 'Namaste, Rutu' })).toBeVisible()
  await page.getByRole('button', { name: 'Workout shuru karo' }).click()
  await expect(page.getByText(/^Set 1 of \d+/)).toBeVisible()
  await page.getByRole('button', { name: /Set done/ }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await page.getByRole('button', { name: /^\+15/ }).click()
  await page.getByRole('button', { name: 'Skip: end rest now' }).click()
  await expect(page.getByText(/^Set 2 of \d+/)).toBeVisible()
  await page.getByRole('button', { name: 'Increase Reps' }).click()
  await page.getByRole('button', { name: /Set done/ }).click()
  await expect(page.getByRole('timer')).toBeVisible() // the set is committed

  // Crash-safety: a reload mid-workout lands straight back in it, both sets intact…
  await page.reload()
  await expect(page.getByRole('button', { name: /set 2 done/ })).toBeVisible()
  // …and from Home the running workout is offered for resume.
  await page.goto('/#/')
  await expect(page.getByText('Workout chal raha hai')).toBeVisible()
  await page.getByRole('button', { name: 'Resume karo' }).click()
  await expect(page.getByRole('button', { name: /set 2 done/ })).toBeVisible()

  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await sheetSettled(page)
  await page.getByRole('button', { name: 'Haan, finish karo' }).click()
  await expect(page.getByText('Date poori hui')).toBeVisible()
  await expect(page.locator('dd').nth(1)).toHaveText('2')
  await page.getByRole('button', { name: 'Shukriya. Ghar chalo.' }).click()
  await expect(page.getByText('1/3 sessions')).toBeVisible()

  // Progress shows the workout in history
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('link', { name: /Full body A/ })).toBeVisible()

  // Offline: the service worker serves the app and the data is still there
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload() // make sure this page is SW-controlled
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Full body A/ })).toBeVisible()
  await context.setOffline(false)

  expectClean(g)
})

test('under-13s are stopped and nothing is stored', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Chalo, shuru karein' }).click()
  await page.getByRole('button', { name: 'Aage chalo' }).click()
  await page.getByRole('button', { name: /Age: 25/ }).click()
  await sheetSettled(page)
  for (const k of ['Delete', 'Delete', '1', '2'])
    await page.getByRole('dialog').getByRole('button', { name: k, exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('FitAashiq is for ages 13 and up.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aage chalo' })).toHaveCount(0)
  const stored = await page.evaluate(async () => {
    const dbs = await indexedDB.databases()
    if (!dbs.some((d) => d.name === 'fitaashiq')) return 0
    return await new Promise<number>((resolve) => {
      const req = indexedDB.open('fitaashiq')
      req.onsuccess = () => {
        const tx = req.result.transaction('profile', 'readonly')
        const count = tx.objectStore('profile').count()
        count.onsuccess = () => {
          resolve(count.result)
        }
      }
    })
  })
  expect(stored).toBe(0)
})

test('bodyweight-only user gets an honest plan and can train "Aaj ghar pe"', async ({ page }) => {
  const g = guard(page)
  await onboard(page, { equipment: /Bodyweight only/ })
  await expect(page.getByText(/no exercise with your kit/).first()).toBeVisible()
  await expect(page.getByText(/resistance band unlocks/)).toBeVisible()
  await page.getByRole('button', { name: 'Pehla workout dekho' }).click()
  await page.getByRole('button', { name: 'Aaj skip' }).click()
  await page.getByRole('radio', { name: 'Tabiyat kharab' }).click()
  await expect(page.getByRole('button', { name: 'Is hafte ka streak pause karo' })).toBeVisible()
  await page.getByRole('button', { name: 'Is hafte ka streak pause karo' }).click()
  await expect(page.getByText(/Streak paused/)).toBeVisible()
  expectClean(g)
})

test("a double tap on the keypad's Done never logs a set underneath it (ghost tap)", async ({
  page,
}) => {
  await onboard(page)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Workout shuru karo' }).click()
  await expect(page.getByText(/^Set 1 of \d+/)).toBeVisible()
  await page.getByRole('button', { name: /^Reps:/ }).click()
  await sheetSettled(page)
  await page.getByRole('dialog').getByRole('button', { name: '7', exact: true }).click()
  const done = page.getByRole('dialog').getByRole('button', { name: 'Done' })
  const box = await done.boundingBox()
  if (!box) throw new Error('no Done button')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  // Two real touches 80 ms apart on the same spot: the second lands where "Set done" may be.
  await page.mouse.click(x, y)
  await page.waitForTimeout(80)
  await page.mouse.click(x, y)
  await page.waitForTimeout(600)
  const sets = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('fitaashiq')
        open.onerror = () => {
          reject(new Error('no db'))
        }
        open.onsuccess = () => {
          const req = open.result.transaction('sets').objectStore('sets').count()
          req.onsuccess = () => {
            resolve(req.result)
          }
        }
      }),
  )
  expect(sets).toBe(0)
})

test('a double tap on "Delete set" deletes the set and logs nothing new (ghost tap)', async ({
  page,
}) => {
  await onboard(page)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Workout shuru karo' }).click()
  await expect(page.getByText(/^Set 1 of \d+/)).toBeVisible()
  await page.getByRole('button', { name: /Set done/ }).click()
  // The logger ignores list taps for a moment after a set (its own double-tap guard).
  await expect(page.getByRole('button', { name: /Set done/ })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await page.getByRole('button', { name: /set 1 done, tap to edit/ }).click()
  await sheetSettled(page)
  const del = page.getByRole('dialog').getByRole('button', { name: /Delete set/ })
  const box = await del.boundingBox()
  if (!box) throw new Error('no Delete button')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.click(x, y)
  await page.waitForTimeout(80)
  await page.mouse.click(x, y) // lands wherever the sheet was: often on "Set done"
  await page.waitForTimeout(600)
  const sets = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('fitaashiq')
        open.onerror = () => {
          reject(new Error('no db'))
        }
        open.onsuccess = () => {
          const req = open.result.transaction('sets').objectStore('sets').count()
          req.onsuccess = () => {
            resolve(req.result)
          }
        }
      }),
  )
  expect(sets).toBe(0)
})

test('a fresh install works from an offline cold start: every lazy screen comes from the precache', async ({
  page,
  context,
}) => {
  // Install: load once online and wait until the service worker controls the page.
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true)
  await context.setOffline(true)
  await page.close()

  // Cold start, offline, before any screen's code was ever fetched.
  const cold = await context.newPage()
  const g = guard(cold)
  const failed: string[] = []
  cold.on('requestfailed', (r) => failed.push(r.url()))
  await onboard(cold) // Onboarding, PlanReady
  await cold.getByRole('button', { name: 'Kyun yeh plan?' }).click()
  await expect(cold.getByRole('heading', { name: 'Why this plan' })).toBeVisible() // Why
  await quickWorkout(cold, 1) // Home, Workout, the copy bank, Summary
  await cold.goto('/#/progress')
  await cold
    .getByRole('link', { name: /Leg Press|Squat|Press|Row/ })
    .first()
    .click()
  await expect(cold.getByRole('button', { name: 'Pause demo' })).toBeVisible() // ExerciseDetail, demo
  await cold.goto('/#/more')
  await expect(cold.getByRole('heading', { name: 'More' })).toBeVisible()
  expect(failed, 'requests that failed offline').toEqual([])
  expectClean(g)
  await context.setOffline(false)
})

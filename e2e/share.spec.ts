import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { expectClean, guard, humanPace, onboard, quickWorkout } from './helpers.ts'

test.beforeEach(({ page }) => {
  humanPace(page)
})

test('the end credits play, a tap skips them, and the story card downloads as a 1080×1920 PNG under the CSP', async ({
  page,
}) => {
  const g = guard(page)
  const assets: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/assets/')) assets.push(r.url())
  })
  await onboard(page)
  await quickWorkout(page, 2)

  // The reveal is decoration over a complete page: final values are there from the start.
  const credits = page.locator('[data-reveal]')
  await expect(page.getByRole('button', { name: 'Story share karo' })).toBeAttached()
  await page.mouse.click(195, 140) // a tap anywhere skips to the end
  await expect(credits).toHaveAttribute('data-reveal', 'done')
  await expect(page.locator('dd').nth(1)).toHaveText('2')
  expect(assets.some((u) => u.includes('StorySheet'))).toBe(false) // loaded only on tap

  await page.getByRole('button', { name: 'Story share karo' }).click()
  const sheet = page.getByRole('dialog', { name: 'Story card' })
  // The card's own status line: the app's toast region also lives in the open sheet (pass 87).
  await expect(sheet.locator('p[role="status"]')).toHaveText(/1080 × 1920 PNG/, {
    timeout: 15_000,
  })
  expect(assets.some((u) => u.includes('StorySheet'))).toBe(true)
  await expect(sheet.getByRole('img', { name: /^Story card: Full body A, / })).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: 'PNG download karo' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^fitaashiq-\d{4}-\d{2}-\d{2}-full-body-a\.png$/)
  const path = await download.path()
  const png = readFileSync(path)
  // PNG signature, then the IHDR chunk's width and height.
  expect([...png.subarray(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG')
  expect(png.readUInt32BE(16)).toBe(1080)
  expect(png.readUInt32BE(20)).toBe(1920)
  await expect(page.getByText('PNG download ho gaya.')).toBeVisible()
  expectClean(g)
})

test.describe('on a tall screen, where the buttons are in view while still hidden', () => {
  test.use({ viewport: { width: 390, height: 1400 } })

  test('a touch meant to skip the credits never presses a button it could not see', async ({
    page,
  }) => {
    const g = guard(page)
    await onboard(page)
    await quickWorkout(page, 1)
    const credits = page.locator('[data-reveal]')
    const home = page.getByRole('button', { name: 'Shukriya. Ghar chalo.' })
    const box = await home.boundingBox()
    if (!box) throw new Error('no Ghar chalo button')
    expect(box.y + box.height).toBeLessThan(1400) // on screen, though not yet revealed
    await expect(credits).toHaveAttribute('data-reveal', 'playing')
    // A real touch (touchstart → touchend → click) right where the hidden button is.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(credits).toHaveAttribute('data-reveal', 'done')
    await page.waitForTimeout(800)
    expect(page.url()).toContain('#/summary/') // the skip did not take the person home
    // Now visible, the same button works on the next tap.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('heading', { name: 'Namaste, Rutu' })).toBeVisible()
    expectClean(g)
  })
})

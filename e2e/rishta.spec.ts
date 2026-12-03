import { expect, test, type Page } from '@playwright/test'
import { expectClean, guard, humanPace, onboard, quickWorkout, sheetSettled } from './helpers.ts'

// Rishta (ADR-027) on the real build: the first workout is a Pehli Date, celebrated once per
// device; the meter explains every point; Yaadein opens from it.

test.beforeEach(({ page }) => {
  humanPace(page)
})

test('the first workout is a Pehli Date: celebrated once, explained, remembered', async ({
  page,
}) => {
  const g = guard(page)
  await onboard(page)
  await page.goto('/#/')
  // Before any workout: a Crush, 10 pyaar from Pehli Date, no ceremony.
  const meter = page.getByRole('button', { name: /^Rishta · level/ })
  await expect(meter).toContainText('Crush')
  await expect(meter).toHaveAccessibleName(/10 pyaar to Pehli Date/) // drawn as "10 pyaar → Pehli Date"

  await quickWorkout(page, 1)
  await page.getByRole('button', { name: 'Shukriya. Ghar chalo.' }).click()

  const ceremony = page.getByRole('dialog', { name: 'Pehli Date' })
  await expect(ceremony).toBeVisible()
  await expect(ceremony).toContainText('Rishta level up')
  await page.waitForTimeout(400)
  await ceremony.getByRole('button', { name: 'Haan, pakka!' }).click()
  await expect(ceremony).toBeHidden()

  await expect(meter).toContainText('Pehli Date')
  await expect(meter).toHaveAccessibleName(/110 pyaar to Dating/)
  await expect(meter).toContainText('110 pyaar →')
  await meter.click()
  await sheetSettled(page)
  const sheet = page.getByRole('dialog', { name: 'Rishta ka hisaab' })
  const workoutRow = sheet.getByRole('row', { name: /Har workout/ })
  await expect(workoutRow).toContainText('1 × 10')
  await expect(workoutRow).toContainText('+10')
  await expect(sheet.getByRole('row', { name: /Kul pyaar/ })).toContainText('10')

  await sheet.getByRole('link', { name: /Yaadein dekho/ }).click()
  await expect(page.getByRole('heading', { name: 'Yaadein', level: 1 })).toBeVisible()
  const got = page.getByRole('region', { name: 'Mil gayi' })
  await expect(got.getByRole('heading', { name: 'Pehla Pyaar' })).toBeVisible()

  // Once per level per device: a reload and a new visit don't bring it back.
  await page.reload()
  await page.goto('/#/')
  await expect(meter).toContainText('Pehli Date')
  await page.waitForTimeout(1500)
  await expect(page.getByRole('dialog', { name: 'Pehli Date' })).toHaveCount(0)
  expectClean(g)
})

test('reduced motion: the ceremony is a calm fade, and still says everything', async ({ page }) => {
  const g = guard(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await onboard(page)
  await quickWorkout(page, 1)
  await page.getByRole('button', { name: 'Shukriya. Ghar chalo.' }).click()
  const ceremony = page.getByRole('dialog', { name: 'Pehli Date' })
  await expect(ceremony).toBeVisible()
  // No burst, rings or rays are drawn.
  const drawn = await ceremony.evaluate((el) =>
    [...el.querySelectorAll('[class*="burst"], [class*="rings"], [class*="rays"]')].map(
      (x) => getComputedStyle(x).display,
    ),
  )
  expect(drawn.length).toBeGreaterThan(0)
  expect(drawn.every((d) => d === 'none')).toBe(true)
  await expect(ceremony).toContainText('Pehli mulaqat ho gayi')
  await page.keyboard.press('Escape')
  await expect(ceremony).toBeHidden()
  expectClean(g)
})

/** A toast the app shows on its own: the backstop for a failure nothing else handled. */
async function raiseToast(page: Page, why: string) {
  await page.evaluate((reason) => {
    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(),
        reason: new Error(reason),
      }),
    )
  }, why)
}

/** The toast is drawn on top (nothing covers it) and is in the accessibility tree (not inert). */
async function expectSeenAndHeard(page: Page, why: string) {
  const toast = page.locator('[aria-live] > div', { hasText: why })
  await expect(toast).toBeVisible()
  await page.waitForTimeout(700) // its drop-in has settled
  const hit = await toast.evaluate((el) => {
    // Toasts let taps through (pointer-events: none), and elementFromPoint skips such boxes too.
    // For this probe only, make it hit-testable: then whatever is drawn on top answers, and an
    // inert toast (outside an open modal) is skipped all the same.
    const region = el.parentElement as HTMLElement
    el.style.pointerEvents = 'auto'
    region.style.pointerEvents = 'auto'
    const r = el.getBoundingClientRect()
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    el.style.pointerEvents = ''
    region.style.pointerEvents = ''
    return { onTop: at !== null && el.contains(at), at: at?.tagName ?? null }
  })
  expect(hit, `what is drawn over the toast (${String(hit.at)})`).toMatchObject({ onTop: true })
  const cdp = await page.context().newCDPSession(page)
  try {
    const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: { ignored: boolean; name?: { value?: string } }[]
    }
    const heard = nodes.filter((n) => !n.ignored && (n.name?.value ?? '').includes(why))
    expect(heard.length, 'the toast in the accessibility tree').toBeGreaterThan(0)
  } finally {
    await cdp.detach()
  }
}

test('a toast is seen and heard above the ceremony, above a sheet, and on the page (pass 87)', async ({
  page,
}) => {
  // A modal <dialog> is drawn in the top layer and makes the rest of the page inert: a toast
  // left in the page sat dimmed under it, and screen readers never heard it.
  const g = guard(page)
  await onboard(page)
  await quickWorkout(page, 1)
  await page.getByRole('button', { name: 'Shukriya. Ghar chalo.' }).click()
  const ceremony = page.getByRole('dialog', { name: 'Pehli Date' })
  await expect(ceremony).toBeVisible()
  await raiseToast(page, 'probe over the ceremony')
  await expectSeenAndHeard(page, 'probe over the ceremony')
  await page.waitForTimeout(400)
  await ceremony.getByRole('button', { name: 'Haan, pakka!' }).click()
  await expect(ceremony).toBeHidden()

  await page.getByRole('button', { name: /^Rishta · level/ }).click()
  await sheetSettled(page)
  const sheet = page.getByRole('dialog', { name: 'Rishta ka hisaab' })
  await raiseToast(page, 'probe over the sheet')
  await expectSeenAndHeard(page, 'probe over the sheet')
  // Still one live region, wherever it is.
  await expect(page.locator('[aria-live]')).toHaveCount(1)

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await raiseToast(page, 'probe on the page')
  await expectSeenAndHeard(page, 'probe on the page')
  await expect(page.locator('[aria-live]')).toHaveCount(1)
  expectClean(g)
})

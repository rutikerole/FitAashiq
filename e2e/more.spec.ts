import { expect, test } from '@playwright/test'
import { expectClean, guard, humanPace, onboard } from './helpers.ts'

// The smallest common Android width: More's controls keep their labels on one line (pass 78:
// "Update my details & health check" broke into two).
test.use({ viewport: { width: 360, height: 740 } })

test.beforeEach(({ page }) => {
  humanPace(page)
})

test('at 360 px the details button reads on one line, and About names this version', async ({
  page,
}) => {
  const g = guard(page)
  await onboard(page)
  await page.goto('/#/more')
  const details = page.getByRole('button', { name: 'Update details & health check' })
  await expect(details).toBeVisible()
  const lines = await details.evaluate((b) => {
    const r = document.createRange()
    r.selectNodeContents(b)
    return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size
  })
  expect(lines).toBe(1)
  await expect(page.getByText(/^FitAashiq v2\.\d+\.\d+ · made by AawaraAashiq/)).toBeVisible()
  expectClean(g)
})

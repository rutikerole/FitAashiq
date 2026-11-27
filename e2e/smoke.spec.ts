import { expect, test } from '@playwright/test'

test('production build loads with no CSP violations', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (msg) => {
    if (msg.text().includes('Content Security Policy')) violations.push(msg.text())
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'FitAashiq' })).toBeVisible()
  expect(violations).toEqual([])
})

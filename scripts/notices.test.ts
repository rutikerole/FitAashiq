// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { noticesText, OUT, SHIPPED } from './notices.ts'

test('the shipped notices are current and cover every runtime dependency and font', () => {
  expect(readFileSync(join(OUT, 'third-party-notices.txt'), 'utf8')).toBe(noticesText())
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>
  }
  for (const name of Object.keys(pkg.dependencies)) expect(SHIPPED).toContain(name)
  // Vite's section is only its core licence: if its LICENSE.md heading ever changes, the split
  // would silently ship all 98 KB (or lose the licence). Either way this fails.
  const vite = noticesText().split(/^vite \d/m)[1] ?? ''
  expect(vite).toMatch(/MIT License/)
  expect(vite.length).toBeLessThan(4000)
  for (const font of ['OFL-BricolageGrotesque.txt', 'OFL-InstrumentSerif.txt'])
    expect(readFileSync(join(OUT, font), 'utf8')).toMatch(/SIL OPEN FONT LICENSE/i)
})

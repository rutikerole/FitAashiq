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
  for (const font of ['OFL-BricolageGrotesque.txt', 'OFL-InstrumentSerif.txt'])
    expect(readFileSync(join(OUT, font), 'utf8')).toMatch(/SIL OPEN FONT LICENSE/i)
})

// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { FOOD_DATA_NOTICES, noticesText, OUT, SHIPPED } from './notices.ts'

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

test('the food-data notices ship word for word, with every licence the data needs', () => {
  expect(readFileSync(join(OUT, 'food-data-notices.txt'), 'utf8')).toBe(FOOD_DATA_NOTICES)
  // USDA FoodData Central: the requested credit, the CC0 dedication and no implied endorsement.
  expect(FOOD_DATA_NOTICES).toContain('FoodData Central: SR Legacy (April 2018), Foundation')
  expect(FOOD_DATA_NOTICES).toContain('https://creativecommons.org/publicdomain/zero/1.0/')
  expect(FOOD_DATA_NOTICES).toContain('USDA does not endorse FitAashiq.')
  // CoFID: the Open Government Licence v3.0 requires this exact statement and a link.
  expect(FOOD_DATA_NOTICES).toContain(
    'Contains public sector information licensed under the Open Government Licence v3.0',
  )
  expect(FOOD_DATA_NOTICES).toContain(
    'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
  )
  expect(FOOD_DATA_NOTICES).toContain("McCance and Widdowson's The Composition of Foods Integrated")
  // Never sources we may not ship (R1 §2, §3).
  expect(FOOD_DATA_NOTICES).not.toMatch(/IFCT|INDB|National Institute of Nutrition|Open Food Facts/)
})

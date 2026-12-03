// Third-party notices for everything that ships to the person's phone (pass 47). The MIT and
// Apache-2.0 licences of the bundled libraries require their notices to travel with every copy,
// as the SIL Open Font License does for the fonts: both go to public/licenses/, which is served
// and precached, and linked from More → About. Run `npm run notices`; a test fails when stale.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

/** Code bundled into the app or its service worker: runtime dependencies and what they pull in. */
export const SHIPPED = [
  'react',
  'react-dom',
  'scheduler',
  'dexie',
  'dexie-react-hooks',
  'valibot',
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
  'workbox-window',
  'vite-plugin-pwa',
  // Vite's own runtime ships in the entry chunk (the modulepreload polyfill, the preload helper).
  'vite',
] as const

/**
 * Only the part of a licence file that covers what ships. Vite's LICENSE.md also carries the
 * licences of its build-time dependencies, none of which reach the phone: just its core licence.
 */
const SHIPPED_PART: Partial<Record<string, (text: string) => string>> = {
  vite: (text) => text.split(/^# Licenses of bundled dependencies/m)[0] ?? text,
}

const FONTS = ['OFL-BricolageGrotesque.txt', 'OFL-InstrumentSerif.txt'] as const

function noticeFor(name: string): string {
  const dir = join(root, 'node_modules', name)
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    version: string
    license?: string
  }
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license'].find((f) =>
    existsSync(join(dir, f)),
  )
  if (!file) throw new Error(`${name}: no licence file to ship`)
  const text = readFileSync(join(dir, file), 'utf8')
  const parts = [
    `${name} ${pkg.version} (${pkg.license ?? 'see below'})`,
    (SHIPPED_PART[name]?.(text) ?? text).trim(),
  ]
  if (existsSync(join(dir, 'NOTICE')))
    parts.push(`NOTICE\n${readFileSync(join(dir, 'NOTICE'), 'utf8').trim()}`)
  return parts.join('\n\n')
}

export function noticesText(): string {
  return [
    'FitAashiq: third-party software notices\n\nThe fonts are under the SIL Open Font License; their licences are in this folder.',
    ...SHIPPED.map(noticeFor),
  ]
    .join(`\n\n${'='.repeat(72)}\n\n`)
    .concat('\n')
}

export const OUT = join(root, 'public', 'licenses')

/**
 * Attribution for Khana's food data (ADR-032), word for word from R1 §6.6. USDA FoodData Central is
 * CC0 (attribution requested, not required); UK CoFID is under the Open Government Licence v3.0,
 * which requires this statement. Shipped as public/licenses/food-data-notices.txt.
 */
export const FOOD_DATA_NOTICES = `Food data in FitAashiq

Ingredient nutrient values
U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human
Nutrition Research Center. FoodData Central: SR Legacy (April 2018), Foundation
Foods (October 2026) and FNDDS 2021-2023 (October 2024). https://fdc.nal.usda.gov/
Public domain, published under CC0 1.0 Universal
(https://creativecommons.org/publicdomain/zero/1.0/).
USDA does not endorse FitAashiq.

Contains public sector information licensed under the Open Government Licence v3.0
(https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
Source: McCance and Widdowson's The Composition of Foods Integrated Dataset 2021,
Public Health England.

Dishes, recipes, cooked yields and portion sizes
FitAashiq's own estimates, calculated from the ingredient values above.
All values are approximate.
`

if (process.argv[1]?.endsWith('notices.ts')) {
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, 'third-party-notices.txt'), noticesText())
  writeFileSync(join(OUT, 'food-data-notices.txt'), FOOD_DATA_NOTICES)
  for (const f of FONTS) copyFileSync(join(root, 'src', 'ui', 'fonts', f), join(OUT, f))
  console.log(`wrote ${OUT}`)
}

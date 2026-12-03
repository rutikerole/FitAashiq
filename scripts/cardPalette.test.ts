// @vitest-environment node
// The colours the Rishta level card, the shaadi card and the ceremony's numeral add (ADR-027,
// ADR-029): built from the card palette (INK, held to tokens.css by storyPalette.test.ts) plus a
// few named extras, each checked for contrast where it carries words.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { FOIL, GOLD_NUMERAL } from '../src/ui/share/cards.ts'
import { INK } from '../src/ui/share/story.ts'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const tokens = read('ui/tokens.css')
const ceremony = read('modules/gym/components/rishta/LevelUp.module.css')
const token = (name: string) =>
  new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)?.[1]?.toLowerCase()

const lum = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x = 0, y = 0] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

test("the foil's text gold is sona-600, and its highlight reads on black", () => {
  expect(FOIL.deep).toBe(token('sona-600'))
  for (const c of [FOIL.shine, FOIL.deep]) expect(ratio(c, INK.bg), c).toBeGreaterThanOrEqual(4.5)
  // The fold (the darker gold in the border) is a line, not text; it still clears 3:1 on black.
  expect(ratio(FOIL.fold, INK.bg)).toBeGreaterThanOrEqual(3)
})

test('the ceremony numeral: white on pink, and #3a2400 on gold (AAA), the same as the card', () => {
  expect(ceremony).toMatch(new RegExp(`\\.gold \\.numeral \\{[^}]*color: ${GOLD_NUMERAL};`))
  expect(ceremony).toMatch(/\.numeral \{[^}]*font-size: 96px;[^}]*color: var\(--text-display\);/)
  expect(ceremony).toMatch(
    /\.numeral \{[^}]*font-family: var\(--font-display\);[^}]*font-weight: 800;/,
  )
  const gold = token('sona-500') ?? ''
  const goldSoft = token('sona-300') ?? ''
  expect(ratio(GOLD_NUMERAL, gold)).toBeGreaterThanOrEqual(7)
  expect(ratio(GOLD_NUMERAL, goldSoft)).toBeGreaterThanOrEqual(7)
  expect(ratio(token('gray-950') ?? '', token('ishq-500') ?? '')).toBeGreaterThanOrEqual(3)
})

test('the ceremony backdrop is black at 0.9 and never blurred', () => {
  expect(ceremony).toMatch(/\.overlay::backdrop \{\s*background: rgb\(0 0 0 \/ 0\.9\);/)
  expect(ceremony).not.toMatch(/backdrop-filter|blur\(/)
})

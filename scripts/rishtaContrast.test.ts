// @vitest-environment node
// WCAG AA for the colours Rishta adds (ADR-027): the letter's own paper and ink, and the tokens
// its text is set in on the surfaces it sits on. Read from the real CSS, like contrast.test.ts.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const tokens = read('ui/tokens.css')
const letter = read('modules/gym/components/rishta/Chitthi.module.css')

const defs = new Map(
  [tokens, letter].flatMap((css) =>
    [...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2]?.trim() ?? '']),
  ),
)

function rgb(name: string): number[] {
  let v = defs.get(name)
  for (let i = 0; v?.startsWith('var(') && i < 10; i++) v = defs.get(v.slice(6, -1))
  const hex = /^#([0-9a-f]{6})$/i.exec(v ?? '')?.[1]
  if (!hex) throw new Error(`--${name} is not a plain colour: ${String(v)}`)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
const lum = (c: number[]) => {
  const [r = 0, g = 0, b = 0] = c.map((x) => {
    const s = x / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x = 0, y = 0] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

test('the letter: ink and rose ink on the paper, and the paper-on-ink button, meet AA', () => {
  expect(ratio('ink', 'paper')).toBeGreaterThanOrEqual(13.9)
  expect(ratio('ink-rose', 'paper')).toBeGreaterThanOrEqual(7.4)
  expect(ratio('paper', 'ink')).toBeGreaterThanOrEqual(4.5)
  expect(ratio('ink-rose', 'paper-2')).toBeGreaterThanOrEqual(4.5) // the greeting peeking out
})

test('Rishta text tokens meet AA on the surfaces they sit on', () => {
  for (const surface of ['bg', 'surface-1', 'surface-2']) {
    // Kickers, points, dates, counts and the gold titles.
    for (const text of ['gold', 'gold-soft', 'accent-soft', 'text-display'])
      expect(ratio(text, surface), `--${text} on --${surface}`).toBeGreaterThanOrEqual(4.5)
  }
  // Dark text on the gold controls and the full gold heart.
  expect(ratio('text-on-accent', 'gold')).toBeGreaterThanOrEqual(4.5)
})

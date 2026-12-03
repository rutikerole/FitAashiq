// @vitest-environment node
// "Naya tu jeeta" never covers a "Set done" that has moved on to another exercise (ADR-028 §3,
// device pass 83). The workout test checks which placement is chosen; this checks where the
// "above" placement is drawn, since jsdom has no layout.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('the above placement is anchored past the dock’s top edge, over the list, and wins over the button placement', () => {
  const css = readFileSync(
    new URL('../src/modules/gym/components/workout/Bursts.module.css', import.meta.url),
    'utf8',
  )
  const rule = /\n\.above\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  // The pill is absolutely placed in the dock: 100% is the dock's own height, so the pill starts
  // a gap above the dock's top edge and covers nothing of it ("Set done" is its bottom row).
  expect(rule).toMatch(/bottom:\s*calc\(100%\s*\+\s*var\(--space-\d\)\)/)
  // Declared after .nayaTu, at the same specificity, so its bottom wins.
  expect(css.indexOf('\n.above {')).toBeGreaterThan(css.indexOf('\n.nayaTu {'))
  expect(/\n\.nayaTu\s*\{[^}]*position:\s*absolute/.test(css)).toBe(true)
})

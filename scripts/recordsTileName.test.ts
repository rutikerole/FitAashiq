// @vitest-environment node
// A Records-wall tile never cuts an exercise name short at 360 px (device pass 83: "Dumbbell
// Romanian…"). The rank and the name share one clamped block of three lines, so every line after
// the first has the tile's full width. Measured on device over all 168 names (ADR-030): none cut at
// 360 or 390. jsdom has no layout, so this holds the rules that measurement depends on.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync(
  new URL('../src/modules/gym/components/progress/RecordsWall.module.css', import.meta.url),
  'utf8',
)
const rule = (sel: string) =>
  new RegExp(`\\n${sel.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? ''

test('the rank and the name are clamped together, to three lines, not the name alone to two', () => {
  const head = rule('.head')
  expect(head).toMatch(/display:\s*-webkit-box/)
  expect(head).toMatch(/-webkit-line-clamp:\s*3/)
  expect(head).toMatch(/overflow:\s*hidden/)
  // The rank flows inline at the start of the first line; it is not a flex column beside the name.
  expect(head).not.toMatch(/display:\s*flex/)
  expect(rule('.rank')).not.toMatch(/(^|[\s;])(display|flex):/)
  // The name no longer clamps itself (that is what left it ~20 px narrower on every line).
  expect(rule('.name')).not.toMatch(/line-clamp|(^|[\s;])display:/)
})

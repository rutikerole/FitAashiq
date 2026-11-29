// @vitest-environment node
// WCAG AA from the real tokens: every text colour on every surface it is used on, and no
// opacity fade on containers that hold text (a fade lowers the contrast of all of it).
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const tokens = read('ui/tokens.css')
const workoutCss = read('modules/gym/screens/Workout.module.css')
const controlsCss = read('ui/components/Controls.module.css')

const defs = new Map(
  [...tokens.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]?.trim()]),
)

function color(name: string): [number, number, number] {
  let v = defs.get(name)
  for (let i = 0; v?.startsWith('var(') && i < 10; i++) v = defs.get(v.slice(6, -1))
  const hex = /^#([0-9a-f]{6})$/i.exec(v ?? '')?.[1]
  if (!hex) throw new Error(`--${name} is not a plain colour: ${String(v)}`)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}
const luminance = (rgb: [number, number, number]) => {
  const [r = 0, g = 0, b = 0] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x, y] = [luminance(color(a)), luminance(color(b))].sort((p, q) => q - p)
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05)
}

test('body text tokens meet WCAG AA (4.5:1) on every surface', () => {
  for (const text of ['text-1', 'text-2', 'text-3'])
    for (const surface of ['bg', 'surface-1', 'surface-2', 'surface-3', 'surface-4'])
      expect(ratio(text, surface), `--${text} on --${surface}`).toBeGreaterThanOrEqual(4.5)
  expect(ratio('text-on-accent', 'accent')).toBeGreaterThanOrEqual(4.5)
})

test('containers with text are never faded with opacity (finished cards, disabled rows)', () => {
  const block = (src: string, selector: string) =>
    new RegExp(`${selector.replace(/[.:]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(src)?.[1] ?? ''
  expect(block(workoutCss, '.cardDone')).not.toMatch(/opacity/)
  expect(block(controlsCss, '.toggleRow:disabled')).not.toMatch(/opacity/)
})

// @vitest-environment node
// WCAG AA from the real tokens: every text colour on every surface it is used on, and no
// opacity fade on containers that hold text (a fade lowers the contrast of all of it).
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const tokens = read('ui/tokens.css')
const workoutCss = read('modules/gym/screens/Workout.module.css')
const controlsCss = read('ui/components/Controls.module.css')
const tabBarCss = read('ui/components/TabBar.module.css')
const onboardingCss = read('modules/gym/screens/Onboarding.module.css')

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
  expect(block(workoutCss, '.cardDone')).toMatch(/border-style: dashed/) // told apart by shape
  expect(block(workoutCss, '.cardDone')).toMatch(/border-color: var\(--line-input\)/)
  expect(ratio('line-input', 'bg')).toBeGreaterThanOrEqual(3)
  expect(block(controlsCss, '.toggleRow:disabled')).not.toMatch(/opacity/)
})

test('state is never shown by hue alone, and every visible label is readable', () => {
  const block = (src: string, selector: string) =>
    new RegExp(`${selector.replace(/[.:[\]'=()]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(src)?.[1] ?? ''
  // Current tab: an accent bar (3:1 against the black bar) on the sliding pill, not just a
  // colour change (ADR-031 moved it from the tab's underline onto the pill).
  expect(block(tabBarCss, '.pill::after')).toMatch(/background: var\(--accent\)/)
  expect(block(tabBarCss, '.pill::after')).toMatch(/height: [3-9]px/)
  expect(ratio('accent', 'bg')).toBeGreaterThanOrEqual(3)
  // Selected segment: inverted pill, far above 3:1 against the track.
  expect(block(controlsCss, ".segment[aria-checked='true']")).toMatch(/background: var\(--text-1\)/)
  expect(ratio('text-1', 'surface-2')).toBeGreaterThanOrEqual(3)
  expect(ratio('bg', 'text-1')).toBeGreaterThanOrEqual(4.5)
  // The nickname placeholder is the field's visible label: a body text colour, not "disabled".
  expect(block(onboardingCss, '.input::placeholder')).toMatch(/var\(--text-[123]\)/)
})

test('high-contrast (forced-colors) mode keeps the current tab and the chosen segment marked', () => {
  // Only rules inside the forced-colors block count, not one elsewhere in the file.
  const forced = (css: string) =>
    /@media \(forced-colors: active\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
  expect(forced(tabBarCss)).toMatch(/aria-current='page'\][^}]*text-decoration: underline/)
  expect(forced(controlsCss)).toMatch(/aria-checked='true'\][^}]*outline: 2px solid Highlight/)
  // Every kind of choice, and switches (on vs off), keep a visible mark.
  for (const chosen of [
    ".chip[aria-pressed='true']",
    ".chip[aria-checked='true']",
    ".card[aria-checked='true']",
  ])
    expect(forced(controlsCss)).toContain(chosen)
  expect(forced(controlsCss)).toMatch(
    /\[aria-checked='true'\] > \.track \{[^}]*background: Highlight/,
  )
})

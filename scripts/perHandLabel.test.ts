// @vitest-environment node
// The per-hand label is spelled in one place, src/core/perHand.ts (ADR-030): the review found
// "kg/haath" in the logger and "/hand" on every other surface.
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { PER_HAND } from '../src/core/perHand.ts'

test('no surface spells the per-hand mark itself: every one goes through src/core/perHand.ts', () => {
  const root = new URL('../src/', import.meta.url)
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('perHand.ts'),
  )
  expect(files.length).toBeGreaterThan(50)
  const spelled = files.filter((f) => {
    // Code only: comments may describe the label.
    const code = readFileSync(new URL(f, root), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1')
    return /\/hand\b|\/haath\b|['"`] per hand['"`]/.test(code)
  })
  expect(spelled).toEqual([])
  expect(PER_HAND).toEqual({ shown: '/haath', spoken: ' per hand' })
})

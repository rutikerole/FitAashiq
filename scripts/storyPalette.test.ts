// @vitest-environment node
// The story card is painted on a canvas, which can't read CSS variables at draw time without the
// DOM, so it carries its own copy of the palette. This keeps that copy equal to the real tokens.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { INK } from '../src/ui/share/story.ts'

const tokens = readFileSync(new URL('../src/ui/tokens.css', import.meta.url), 'utf8')
const token = (name: string) =>
  new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)?.[1]?.toLowerCase()

test('the story card palette mirrors the design tokens exactly', () => {
  expect(INK.bg).toBe(token('gray-0'))
  expect(INK.display).toBe(token('gray-950'))
  expect(INK.text1).toBe(token('gray-900'))
  expect(INK.text2).toBe(token('gray-700'))
  expect(INK.text3).toBe(token('gray-600'))
  expect(INK.ishq).toBe(token('ishq-500'))
  expect(INK.ishqSoft).toBe(token('ishq-300'))
  expect(INK.ishqDeep).toBe(token('ishq-800'))
  expect(INK.sona).toBe(token('sona-500'))
  expect(INK.sonaSoft).toBe(token('sona-300'))
  expect(INK.body).toBe(token('gray-200'))
  INK.heat.forEach((c, i) => {
    expect(c, `heat-${String(i)}`).toBe(token(`heat-${String(i)}`))
  })
})

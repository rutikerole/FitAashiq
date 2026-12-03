import { expect, test } from 'vitest'
import { isChunkGone } from './chunks.ts'

test('a chunk that could not be fetched, in each browser’s words, is a stale chunk', () => {
  const url = 'https://fit-aashiq.vercel.app/assets/RishtaCardSheet-4hnRwoek.js'
  for (const message of [
    `Failed to fetch dynamically imported module: ${url}`, // Chrome, Edge
    `error loading dynamically imported module: ${url}`, // Firefox
    'Importing a module script failed.', // Safari
    'Unable to preload CSS for /assets/RishtaCardSheet-Dk2.css', // Vite's preload of its CSS
  ]) {
    expect(isChunkGone(new TypeError(message))).toBe(true)
    // Wrapped by something else, it is still a stale chunk.
    expect(isChunkGone(new Error('could not mock', { cause: new TypeError(message) }))).toBe(true)
  }
})

test('a genuine error in code that did load is not a stale chunk (pass 86)', () => {
  expect(isChunkGone(new TypeError("Cannot read properties of undefined (reading 'level')"))).toBe(
    false,
  )
  expect(isChunkGone(new RangeError('Maximum call stack size exceeded'))).toBe(false)
  expect(isChunkGone(undefined)).toBe(false)
  expect(isChunkGone({ message: 'Failed to fetch dynamically imported module' })).toBe(false)
})

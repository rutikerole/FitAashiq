import fc from 'fast-check'
import { expect, test } from 'vitest'
import { cleanNickname, cleanText, fitNickname, NICKNAME_MAX } from './text.ts'

test('a nickname stays within the limit once normalised, cut between letters', () => {
  const qa = 'क़' // क़: two UTF-16 units after NFC
  const name = cleanNickname(qa.repeat(30))
  expect(name.length).toBeLessThanOrEqual(NICKNAME_MAX)
  expect(name).toBe(cleanText(name)) // already what an import would read
  expect(name).toBe('क़'.repeat(15))
  expect(cleanNickname('  Rutu  ')).toBe('Rutu')
  expect(cleanNickname('😀'.repeat(20))).toBe('😀'.repeat(15)) // no lone surrogate
})

test('a nickname is cut between visible characters, never inside one', () => {
  const base = 'Aawara Aashiq ka pyaara dost ' // 29 units
  // क़ is two units after NFC: it doesn't fit, so it is left out whole, not cut to क.
  expect(cleanNickname(base + '\u0958')).toBe(base.trim())
  expect(fitNickname(base + '\u0958')).toBe(base) // while typing, the space stays
  const family = '👨‍👩‍👧' // one visible character, 8 units
  expect(fitNickname('x'.repeat(25) + family)).toBe('x'.repeat(25))
  expect(fitNickname('Rutu ')).toBe('Rutu ')
})

test('cleaning is idempotent, even with a removed character between a letter and its accent', () => {
  expect(cleanNickname('e‮́')).toBe('é') // é, composed
  fc.assert(
    fc.property(fc.string({ unit: 'binary' }), (s) => {
      const once = cleanNickname(s)
      expect(cleanNickname(once)).toBe(once)
      expect(cleanText(once)).toBe(once) // what an import's reviver does to it
    }),
    { numRuns: 2000 },
  )
})

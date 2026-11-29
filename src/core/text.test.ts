import fc from 'fast-check'
import { expect, test } from 'vitest'
import { cleanNickname, cleanText, fitNickname, fitNicknameEdit, NICKNAME_MAX } from './text.ts'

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

test('editing in the middle never drops text after the caret, and the caret stays put', () => {
  const full = 'a'.repeat(30)
  // At the limit: a letter typed at position 5 is refused in place, like maxLength.
  expect(fitNicknameEdit(full, `${full.slice(0, 5)}X${full.slice(5)}`, 6)).toEqual({
    value: full,
    caret: 5,
  })
  // न then the nukta key in the middle: composed to ऩ, the caret right after it, the tail kept.
  expect(fitNicknameEdit('Rajन bhai', 'Rajऩ bhai', 5)).toEqual({
    value: 'Rajऩ bhai',
    caret: 4,
  })
  // A paste longer than the room is cut, not the text around it.
  expect(fitNicknameEdit('ab', `a${'x'.repeat(40)}b`, 41)).toEqual({
    value: `a${'x'.repeat(28)}b`,
    caret: 29,
  })
  // Deleting works as usual.
  expect(fitNicknameEdit('Rutu', 'Rtu', 1)).toEqual({ value: 'Rtu', caret: 1 })
})

test('replacing a selection with a letter that grows under NFC never cuts the text after it', () => {
  const full = 'abcdefghij'.repeat(3)
  // "c" (position 2) selected and replaced by क़ (one unit typed, two once normalised): no room.
  const raw = `ab\u0958${full.slice(3)}`
  expect(fitNicknameEdit(full, raw, 3).value).toBe(`ab${full.slice(3)}`)
})

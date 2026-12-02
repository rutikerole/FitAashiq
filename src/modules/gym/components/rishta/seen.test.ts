import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  LETTER_PREFIX,
  SEEN_KEY,
  dismissLetter,
  letterDismissed,
  keepLetter,
  markSeen,
  seenLevel,
  shownLetter,
} from './seen.ts'

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('nothing celebrated yet is level 1', () => {
  expect(seenLevel(123)).toBe(1)
})

test('the level is remembered for the history it was reached in, and only that one', () => {
  markSeen(4, 1000)
  expect(localStorage.getItem(SEEN_KEY)).toBe(JSON.stringify({ level: 4, since: 1000 }))
  expect(seenLevel(1000)).toBe(4)
  expect(seenLevel(2000)).toBe(1) // everything deleted, or another backup: a new journey
  expect(seenLevel(null)).toBe(1)
})

test('a damaged value counts as nothing seen', () => {
  localStorage.setItem(SEEN_KEY, '{not json')
  expect(seenLevel(1)).toBe(1)
  localStorage.setItem(SEEN_KEY, JSON.stringify({ level: 'four', since: 1 }))
  expect(seenLevel(1)).toBe(1)
})

test('blocked storage: remembered for this page instead, so nothing repeats on every visit', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'key').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(seenLevel(7)).toBe(1)
  markSeen(3, 7)
  expect(seenLevel(7)).toBe(3)
  expect(letterDismissed('2026-01-05')).toBe(false)
  dismissLetter('2026-01-05')
  expect(letterDismissed('2026-01-05')).toBe(true)
  dismissLetter('2026-01-12') // a new week: the old one is forgotten
  expect(letterDismissed('2026-01-05')).toBe(false)
  expect(letterDismissed('2026-01-12')).toBe(true)
})

test('working storage is the truth: clearing it brings the letter back', () => {
  dismissLetter('2026-01-05')
  expect(letterDismissed('2026-01-05')).toBe(true)
  localStorage.clear()
  expect(letterDismissed('2026-01-05')).toBe(false)
})

test("dismissing a week's letter forgets older weeks, and touches nothing else", () => {
  localStorage.setItem(`${LETTER_PREFIX}2025-12-29`, '1')
  localStorage.setItem(`${LETTER_PREFIX}2025-12-22`, '1')
  localStorage.setItem('fa:other', 'keep')
  markSeen(2, 5)
  dismissLetter('2026-01-05')
  expect(letterDismissed('2026-01-05')).toBe(true)
  expect(letterDismissed('2025-12-29')).toBe(false)
  expect(letterDismissed('2025-12-22')).toBe(false)
  expect(localStorage.getItem('fa:other')).toBe('keep')
  expect(seenLevel(5)).toBe(2)
})

test('the letter shown this week is kept for the week; a new week forgets the old', () => {
  expect(shownLetter('2026-03-02')).toBeNull()
  keepLetter('2026-03-02', { id: 'miss-01', from: 'chest', days: 9, since: 5 })
  expect(shownLetter('2026-03-02')).toEqual({ id: 'miss-01', from: 'chest', days: 9, since: 5 })
  dismissLetter('2026-03-02') // putting it away keeps what it said
  expect(shownLetter('2026-03-02')).not.toBeNull()
  keepLetter('2026-03-09', { id: 'praise-01', from: 'back', sets: 7 })
  expect(shownLetter('2026-03-02')).toBeNull()
  expect(letterDismissed('2026-03-02')).toBe(false)
  expect(shownLetter('2026-03-09')).toEqual({ id: 'praise-01', from: 'back', sets: 7 })
  localStorage.setItem(`${LETTER_PREFIX}2026-03-09:shown`, '{oops')
  expect(shownLetter('2026-03-09')).toBeNull()
  localStorage.setItem(`${LETTER_PREFIX}2026-03-09:shown`, JSON.stringify({ id: 3 }))
  expect(shownLetter('2026-03-09')).toBeNull()
})

test('full storage (writes throw, reads work): what was put away stays away for this page', () => {
  // An older value is still readable: the failed write must not let it win.
  markSeen(2, 9)
  dismissLetter('2026-02-02')
  localStorage.removeItem(`${LETTER_PREFIX}2026-02-02`)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  markSeen(4, 9)
  expect(localStorage.getItem(SEEN_KEY)).toBe(JSON.stringify({ level: 2, since: 9 }))
  expect(seenLevel(9)).toBe(4)
  expect(letterDismissed('2026-02-09')).toBe(false)
  dismissLetter('2026-02-09')
  expect(letterDismissed('2026-02-09')).toBe(true)
  // Space again: a write that works is the truth once more.
  vi.restoreAllMocks()
  markSeen(5, 9)
  localStorage.setItem(SEEN_KEY, JSON.stringify({ level: 6, since: 9 }))
  expect(seenLevel(9)).toBe(6)
})

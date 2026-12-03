import { afterEach, expect, test, vi } from 'vitest'
import { createTapGuard } from './tapGuard.ts'

afterEach(() => {
  vi.useRealTimers()
})

test('ignores taps inside the window; re-arming extends it; onEnd runs once at the end', () => {
  vi.useFakeTimers()
  const g = createTapGuard(350, () => Date.now()) // fake timers move Date.now too
  const ended = vi.fn()
  expect(g.active()).toBe(false)
  g.arm(ended)
  vi.advanceTimersByTime(100)
  expect(g.active()).toBe(true)
  g.arm(ended) // a later accepted tap re-arms: the window now ends at 450 ms
  vi.advanceTimersByTime(250) // 350 ms: the first timer fires inside the second window
  expect(ended).not.toHaveBeenCalled()
  expect(g.active()).toBe(true)
  vi.advanceTimersByTime(100) // 450 ms
  expect(g.active()).toBe(false)
  expect(ended).toHaveBeenCalledTimes(1)
})

test('a timer that fires before the clock says the window is over still ends it', () => {
  vi.useFakeTimers()
  let skew = 0
  const g = createTapGuard(350, () => Date.now() + skew)
  const ended = vi.fn()
  g.arm(ended) // the window ends at clock 350
  skew = -2 // the timer then fires when the clock still reads 348
  vi.advanceTimersByTime(350)
  expect(ended).not.toHaveBeenCalled()
  expect(g.active()).toBe(true)
  vi.advanceTimersByTime(2) // the re-check waits out the rest
  expect(ended).toHaveBeenCalledTimes(1)
  expect(g.active()).toBe(false)
})

test('a later, shorter arm never cuts a longer window short', () => {
  vi.useFakeTimers()
  const g = createTapGuard(350, () => Date.now())
  const ended = vi.fn()
  g.arm(ended, 900) // a layout that moved on its own: 900 ms
  vi.advanceTimersByTime(100)
  g.arm(ended) // an accepted tap inside it asks for 350 ms (to 450): the 900 ms window stands
  vi.advanceTimersByTime(400) // 500 ms
  expect(g.active()).toBe(true)
  expect(ended).not.toHaveBeenCalled()
  vi.advanceTimersByTime(399) // 899 ms
  expect(g.active()).toBe(true)
  vi.advanceTimersByTime(1) // 900 ms
  expect(g.active()).toBe(false)
  expect(ended).toHaveBeenCalledTimes(1)
})

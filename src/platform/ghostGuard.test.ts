import { afterEach, expect, test, vi } from 'vitest'
import { armGhostGuard, GHOST_MS, ghostGuardActive, installGhostGuard } from './ghostGuard.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('real taps right after the screen changed are ignored; later ones and synthetic ones pass', () => {
  let t = 10_000
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const doc = document.implementation.createHTMLDocument('x')
  const button = doc.createElement('button')
  doc.body.append(button)
  const onClick = vi.fn()
  button.addEventListener('click', onClick)
  // In jsdom every event is synthetic: treat clicks marked "real" as trusted.
  installGhostGuard(doc, (e) => (e as MouseEvent).detail === 1)
  const realTap = () => button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))

  armGhostGuard()
  expect(document.documentElement.hasAttribute('data-ghost')).toBe(true)
  t += 80
  realTap()
  expect(onClick).not.toHaveBeenCalled() // the ghost tap
  button.click() // a programmatic or keyboard click (detail 0) is never a ghost tap
  expect(onClick).toHaveBeenCalledTimes(1)
  t += GHOST_MS
  expect(ghostGuardActive()).toBe(false)
  realTap()
  expect(onClick).toHaveBeenCalledTimes(2)
})

test('the data-ghost marker clears once the window has passed', () => {
  vi.useFakeTimers()
  armGhostGuard(GHOST_MS, () => Date.now())
  expect(document.documentElement.hasAttribute('data-ghost')).toBe(true)
  vi.advanceTimersByTime(GHOST_MS + 1)
  expect(document.documentElement.hasAttribute('data-ghost')).toBe(false)
})

test('a held Enter presses once: its auto-repeats never reach the page', () => {
  const doc = document.implementation.createHTMLDocument('x')
  const button = doc.createElement('button')
  const area = doc.createElement('textarea')
  doc.body.append(button, area)
  const onKey = vi.fn()
  doc.body.addEventListener('keydown', onKey)
  installGhostGuard(doc)
  const press = (el: Element, repeat: boolean, key = 'Enter') => {
    const e = new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true })
    el.dispatchEvent(e)
    return e.defaultPrevented
  }
  expect(press(button, false)).toBe(false) // the press itself
  expect(press(button, true)).toBe(true) // the repeats: no click, no handler
  expect(press(button, true)).toBe(true)
  expect(onKey).toHaveBeenCalledTimes(1)
  expect(press(area, true)).toBe(false) // typing new lines
  expect(press(button, true, 'ArrowDown')).toBe(false) // other keys repeat as usual
  expect(onKey).toHaveBeenCalledTimes(3)
})

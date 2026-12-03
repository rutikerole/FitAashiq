import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { weightUnit } from '../../../../core/perHand.ts'
import { StrengthChart } from './StrengthChart.tsx'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 2, 12).getTime()
const points = [60, 65, 62.5, 70].map((y, i) => ({
  x: NOW - (40 - i * 10) * DAY,
  y,
  record: false,
}))

// jsdom has no pointer capture.
const had = Object.getOwnPropertyDescriptor(Element.prototype, 'setPointerCapture')
beforeEach(() => {
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: () => undefined,
  })
})
afterEach(() => {
  if (had) Object.defineProperty(Element.prototype, 'setPointerCapture', had)
  else Reflect.deleteProperty(Element.prototype, 'setPointerCapture')
})

const chart = () =>
  render(<StrengthChart points={points} unit="kg" decimals={1} label="Bench" now={NOW} />)
const scrubbing = (slider: HTMLElement) => slider.querySelector('[data-scrubbing]') !== null

test('a touch that turns into a page scroll leaves no scrub line behind', () => {
  chart()
  const slider = screen.getByRole('slider')
  fireEvent.pointerDown(slider, { pointerId: 1, pointerType: 'touch', clientX: 0 })
  expect(scrubbing(slider)).toBe(true) // the finger landed on the first session
  expect(slider.getAttribute('aria-valuenow')).toBe('1')
  fireEvent.pointerCancel(slider, { pointerId: 1, pointerType: 'touch' }) // the page scrolled
  expect(scrubbing(slider)).toBe(false)
  expect(slider.getAttribute('aria-valuenow')).toBe('4') // back on the latest
})

test('a scroll that starts on a focused chart returns the scrubber where it was', () => {
  chart()
  const slider = screen.getByRole('slider')
  act(() => {
    slider.focus()
  })
  fireEvent.keyDown(slider, { key: 'ArrowLeft' })
  expect(slider.getAttribute('aria-valuenow')).toBe('3')
  fireEvent.pointerDown(slider, { pointerId: 1, pointerType: 'touch', clientX: 0 })
  expect(slider.getAttribute('aria-valuenow')).toBe('1')
  fireEvent.pointerCancel(slider, { pointerId: 1, pointerType: 'touch' })
  expect(slider.getAttribute('aria-valuenow')).toBe('3')
  expect(scrubbing(slider)).toBe(true)
})

test('a real drag that ends keeps the session it ended on', () => {
  chart()
  const slider = screen.getByRole('slider')
  fireEvent.pointerDown(slider, { pointerId: 1, pointerType: 'touch', clientX: 0 })
  fireEvent.pointerUp(slider, { pointerId: 1, pointerType: 'touch' })
  expect(slider.getAttribute('aria-valuenow')).toBe('1')
  expect(scrubbing(slider)).toBe(true)
})

test('a dumbbell pair’s curve shows kg/haath and the scrubber reads it as kg per hand', () => {
  const unit = weightUnit('metric', true)
  render(
    <StrengthChart
      points={points}
      unit={unit.shown}
      spokenUnit={unit.spoken}
      decimals={1}
      label="Dumbbell Bench Press"
      now={NOW}
    />,
  )
  const slider = screen.getByRole('slider')
  expect(slider.getAttribute('aria-valuetext')).toMatch(/: 70 kg per hand$/)
  expect(slider.textContent).toContain('70 kg/haath')
})

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Saans } from './Saans.tsx'

const timer = () => screen.getByRole('timer')

test('the countdown sits big in the ring, with the breath in words', () => {
  render(<Saans remaining={90_000} total={120_000} sinceStart={1000} />)
  expect(timer().textContent).toBe('Rest 1:30Saans lo')
})

test('breathes in for 4 s, then out for 6 s', () => {
  const view = render(<Saans remaining={90_000} total={120_000} sinceStart={3900} />)
  expect(timer().textContent).toContain('Saans lo')
  view.rerender(<Saans remaining={89_000} total={120_000} sinceStart={4100} />)
  expect(timer().textContent).toContain('Chhodo')
  view.rerender(<Saans remaining={80_000} total={120_000} sinceStart={10_100} />)
  expect(timer().textContent).toContain('Saans lo')
})

test('the last 3 seconds are a heartbeat, then overtime counts up', () => {
  const view = render(<Saans remaining={2500} total={120_000} sinceStart={117_500} />)
  expect(timer().textContent).toBe('Rest 0:03Taiyaar?')
  view.rerender(<Saans remaining={-5000} total={120_000} sinceStart={125_000} />)
  expect(timer().textContent).toBe('Rest +0:05Chalo!')
})

test('the breath animation starts where the maths says, and stays put on later renders', () => {
  const view = render(<Saans remaining={60_000} total={120_000} sinceStart={13_500} />)
  const ring = timer().parentElement
  expect(ring?.style.getPropertyValue('--breath')).toBe('10000ms')
  expect(ring?.style.getPropertyValue('--breath-delay')).toBe('-3500ms')
  view.rerender(<Saans remaining={59_750} total={120_000} sinceStart={13_750} />)
  // Changing the delay mid-rest would make the ring jump.
  expect(ring?.style.getPropertyValue('--breath-delay')).toBe('-3500ms')
})

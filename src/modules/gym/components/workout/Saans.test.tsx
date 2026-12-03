import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { READY_MS, saansLabel } from './rest.ts'
import { Saans } from './Saans.tsx'

const timer = () => screen.getByRole('timer')

test('the countdown sits big in the ring, with the breath in words', () => {
  render(<Saans remaining={90_000} total={120_000} sinceStart={1000} />)
  expect(timer().textContent).toBe('Rest 1:30Saans lo')
})

test('one calm word through the rest: "Saans lo", never "Chhodo" (it reads as "quit")', () => {
  // In- and out-breath alike: the ring breathes, the word stays.
  const view = render(<Saans remaining={90_000} total={120_000} sinceStart={3900} />)
  expect(timer().textContent).toContain('Saans lo')
  view.rerender(<Saans remaining={89_000} total={120_000} sinceStart={4100} />)
  expect(timer().textContent).toContain('Saans lo')
  expect(timer().textContent).not.toContain('Chhodo')
  view.rerender(<Saans remaining={10_001} total={120_000} sinceStart={8100} />)
  expect(timer().textContent).toContain('Saans lo')
})

test('the last 10 seconds ask "Taiyaar?"; when the rest ends it says "Chalo!" in gold', () => {
  const view = render(<Saans remaining={10_000} total={120_000} sinceStart={110_000} />)
  expect(timer().textContent).toBe('Rest 0:10Taiyaar?')
  view.rerender(<Saans remaining={0} total={120_000} sinceStart={120_000} />)
  expect(timer().textContent).toBe('Rest +0:00Chalo!')
})

test('the words come from one rule (shared with the logger, which opens at READY_MS)', () => {
  expect(READY_MS).toBe(10_000)
  expect(saansLabel(READY_MS + 1)).toBe('Saans lo')
  expect(saansLabel(READY_MS)).toBe('Taiyaar?')
  expect(saansLabel(1)).toBe('Taiyaar?')
  expect(saansLabel(0)).toBe('Chalo!')
  expect(saansLabel(-60_000)).toBe('Chalo!')
})

test('the calm rest gets the big ring; beside an open logger it is compact', () => {
  const view = render(<Saans remaining={90_000} total={120_000} sinceStart={1000} />)
  expect(view.container.querySelector('svg')?.getAttribute('width')).toBe('140')
  view.rerender(<Saans remaining={90_000} total={120_000} sinceStart={1000} size="compact" />)
  expect(view.container.querySelector('svg')?.getAttribute('width')).toBe('96')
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

import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Barbell } from './Barbell.tsx'

const plates = (side: 'all' | 'leaving' = 'all') =>
  [...document.querySelectorAll<SVGGElement>('[data-plate]')]
    .filter((g) => side === 'all' || g.hasAttribute('data-leaving'))
    .map((g) => Number(g.dataset.plate))

afterEach(() => {
  delete document.documentElement.dataset.motion
  vi.useRealTimers()
})

test('the bar is drawn with its plates on both sides, and says them in words', () => {
  render(<Barbell plates={[20, 10]} units="metric" />)
  expect(screen.getByRole('img', { name: 'Per side: 20 + 10 kg' })).toBeTruthy()
  expect(plates().sort((a, b) => a - b)).toEqual([10, 10, 20, 20])
})

test('an empty bar says so', () => {
  render(<Barbell plates={[]} units="metric" />)
  expect(screen.getByRole('img', { name: 'Empty bar' })).toBeTruthy()
  expect(plates()).toEqual([])
})

test('imperial plates are named in pounds', () => {
  render(<Barbell plates={[45, 25]} units="imperial" />)
  expect(screen.getByRole('img', { name: 'Per side: 45 + 25 lb' })).toBeTruthy()
})

test('plates that come off slide away for a moment, then are gone', () => {
  vi.useFakeTimers()
  const view = render(<Barbell plates={[20, 5]} units="metric" />)
  view.rerender(<Barbell plates={[20]} units="metric" />)
  expect(screen.getByRole('img', { name: 'Per side: 20 kg' })).toBeTruthy()
  expect(plates('leaving')).toEqual([5, 5])
  act(() => {
    vi.advanceTimersByTime(400)
  })
  expect(plates('leaving')).toEqual([])
  expect(plates()).toEqual([20, 20])
})

test('a plate put back while it is still sliding off is drawn once, not twice', () => {
  vi.useFakeTimers()
  const view = render(<Barbell plates={[20, 5]} units="metric" />)
  view.rerender(<Barbell plates={[20]} units="metric" />)
  view.rerender(<Barbell plates={[20, 5]} units="metric" />)
  expect(plates('leaving')).toEqual([])
  expect(plates().sort((a, b) => a - b)).toEqual([5, 5, 20, 20])
})

test('with reduced motion, plates come off at once', () => {
  document.documentElement.dataset.motion = 'reduced'
  const view = render(<Barbell plates={[20, 5]} units="metric" />)
  view.rerender(<Barbell plates={[20]} units="metric" />)
  expect(plates('leaving')).toEqual([])
  expect(plates()).toEqual([20, 20])
})

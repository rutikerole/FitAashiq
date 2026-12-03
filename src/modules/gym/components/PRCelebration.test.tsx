import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ghostGuardActive } from '../../../platform/ghostGuard.ts'
import { PRCelebration } from './PRCelebration.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

test('closing the PR overlay guards the screen beneath against the second touch', () => {
  let t = 3e9
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const view = render(
    <PRCelebration
      value="60 kg"
      delta="+2.5 kg"
      exerciseName="Squat"
      line={null}
      onDone={() => undefined}
    />,
  )
  t += 10_000
  expect(ghostGuardActive()).toBe(false)
  view.unmount() // "Aage badho"
  expect(ghostGuardActive()).toBe(true)
})

test('the overlay ignores the second touch of the tap that logged the PR', () => {
  let t = 4e9
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  render(
    <PRCelebration
      value="60 kg"
      delta={null}
      exerciseName="Squat"
      line={null}
      onDone={() => undefined}
    />,
  )
  t += 80
  expect(ghostGuardActive()).toBe(true)
})

test('a per-hand record is read "per hand", never "slash haath" (pass 86)', () => {
  render(
    <PRCelebration
      value={{ shown: '12 kg/haath', spoken: '12 kg per hand' }}
      delta={{ shown: '+2 kg/haath', spoken: '+2 kg per hand' }}
      exerciseName="Dumbbell Floor Press"
      line={null}
      onDone={() => undefined}
    />,
  )
  // Read out: the spoken form. On screen: the brand's "/haath", hidden from screen readers.
  expect(screen.getByText('12 kg per hand').className).toBe('visually-hidden')
  expect(screen.getByText('+2 kg per hand').className).toBe('visually-hidden')
  expect(screen.getByText('12 kg/haath').getAttribute('aria-hidden')).toBe('true')
  expect(screen.getByText('+2 kg/haath').getAttribute('aria-hidden')).toBe('true')
})

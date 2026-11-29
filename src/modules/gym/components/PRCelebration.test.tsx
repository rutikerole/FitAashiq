import { render } from '@testing-library/react'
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

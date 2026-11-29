import { act, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { exercise } from '../../core/engine/candidates.ts'
import { ExerciseDemo } from './ExerciseDemo.tsx'

test('the demo follows the motion setting even when it arrives after first render', async () => {
  render(<ExerciseDemo exercise={exercise('leg-press')} />)
  expect(screen.getByRole('img', { name: /Animated demo/ })).toBeTruthy()
  await act(async () => {
    document.documentElement.dataset.motion = 'reduced' // App applies the saved setting
    await Promise.resolve()
  })
  expect(await screen.findByRole('img', { name: /Start and end positions/ })).toBeTruthy()
  delete document.documentElement.dataset.motion
})

test('the motion subscription is made once, not again on every re-render', () => {
  const made = vi.fn()
  const Real = globalThis.MutationObserver
  vi.stubGlobal(
    'MutationObserver',
    class extends Real {
      constructor(cb: MutationCallback) {
        super(cb)
        made()
      }
    },
  )
  const view = render(<ExerciseDemo exercise={exercise('leg-press')} />)
  for (let i = 0; i < 5; i++)
    view.rerender(<ExerciseDemo exercise={exercise('leg-press')} size={200 + i} />)
  expect(made).toHaveBeenCalledTimes(1)
  vi.unstubAllGlobals()
})

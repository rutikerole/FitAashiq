import { act, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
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

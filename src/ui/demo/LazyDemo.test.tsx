import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { exercise } from '../../core/engine/candidates.ts'

// The chunk a stale window can no longer fetch after an update removed it.
vi.mock('./ExerciseDemo.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

test('a demo whose code cannot load says so, instead of the error screen or a reload', async () => {
  const { Demo } = await import('./LazyDemo.tsx')
  render(<Demo exercise={exercise('leg-press')} pause={{ onToggle: () => undefined }} />)
  expect(await screen.findByText(/Demo is not available right now/)).toBeTruthy()
  // No "Pause demo" for a demo that isn't there (pass 49).
  expect(screen.queryByRole('button', { name: /Pause demo|Play demo/ })).toBeNull()
})

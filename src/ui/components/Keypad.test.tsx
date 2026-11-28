import { render } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Keypad } from './Keypad.tsx'

test('the whole-number keypad renders without React key clashes', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  try {
    render(
      <Keypad
        open
        title="Reps"
        unit="reps"
        initial={8}
        decimals={false}
        max={200}
        onDone={() => undefined}
        onClose={() => undefined}
      />,
    )
    expect(error).not.toHaveBeenCalled()
  } finally {
    error.mockRestore()
  }
})

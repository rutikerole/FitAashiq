import { fireEvent, render, screen } from '@testing-library/react'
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

test('a hardware keyboard types straight in: digits, a decimal comma, Backspace, Enter for Done', () => {
  const done = vi.fn()
  render(
    <Keypad
      open
      title="Weight"
      unit="kg"
      initial={20}
      decimals
      max={1000}
      onDone={done}
      onClose={() => undefined}
    />,
  )
  for (const key of ['6', '2', ',', '5', '7', 'Backspace'])
    fireEvent.keyDown(document.body, { key })
  expect(screen.getByText('62.5')).toBeTruthy()
  fireEvent.keyDown(document.body, { key: 'Enter' })
  expect(done).toHaveBeenCalledWith(62.5)
})

test('Enter on one of the pad’s keys presses that key; anywhere else in the sheet it is Done', () => {
  const done = vi.fn()
  render(
    <Keypad
      open
      title="Reps"
      unit="reps"
      initial={8}
      decimals={false}
      max={200}
      onDone={done}
      onClose={() => undefined}
    />,
  )
  const one = screen.getByRole('button', { name: '1' })
  one.focus()
  fireEvent.keyDown(one, { key: 'Enter' })
  expect(done).not.toHaveBeenCalled()
  // No decimal point on this pad: "." does nothing; shortcuts with a modifier are left alone.
  fireEvent.keyDown(document.body, { key: '1' })
  fireEvent.keyDown(document.body, { key: '.' })
  fireEvent.keyDown(document.body, { key: '2', ctrlKey: true })
  expect(screen.getByText('1', { selector: 'span' })).toBeTruthy()
  // The sheet opens with focus on its close button: Enter there keeps the typed number.
  const close = screen.getByRole('button', { name: /close/i })
  close.focus()
  fireEvent.keyDown(close, { key: 'Enter' })
  expect(done).toHaveBeenCalledWith(1)
})

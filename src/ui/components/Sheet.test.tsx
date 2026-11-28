import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Sheet, SHEET_GUARD_MS } from './Sheet.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

test('clicks inside a sheet right after it opens are the double tap that opened it', () => {
  let t = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const onDelete = vi.fn()
  const onClose = vi.fn()
  render(
    <Sheet open title="Finish?" onClose={onClose}>
      <button type="button" onClick={onDelete}>
        Delete
      </button>
    </Sheet>,
  )
  const del = screen.getByRole('button', { name: 'Delete', hidden: true })
  t += 80 // the second touch of the double tap
  fireEvent.click(del)
  fireEvent.click(del.closest('dialog') as HTMLElement) // ...or the backdrop
  expect(onDelete).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  t += SHEET_GUARD_MS // a deliberate tap, after reading
  fireEvent.click(del)
  expect(onDelete).toHaveBeenCalledTimes(1)
})

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { SHEET_GUARD_MS } from '../../../ui/components/Sheet.tsx'
import { AtHomeSheet } from './AtHomeSheet.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

const checked = () =>
  screen
    .getAllByRole('radio', { hidden: true })
    .filter((r) => r.getAttribute('aria-checked') === 'true')
    .map((r) => r.textContent)

test('a double tap on "Different gym" stays on it, though the sheet shrinks under the finger (pass 87)', () => {
  let t = 5e9 // clear of any ghost window an earlier test opened
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  render(<AtHomeSheet open onClose={vi.fn()} initial="home" initialExtras={[]} onStart={vi.fn()} />)
  t += 1000 // the options have been read
  fireEvent.click(screen.getByRole('radio', { name: /Different gym/, hidden: true }), { detail: 1 })
  expect(checked()).toEqual(['Different gymFull equipment'])
  // The extras are gone and the sheet is shorter: "Bodyweight only" is now under the finger.
  expect(screen.queryByRole('group', { name: 'Extra equipment today', hidden: true })).toBeNull()
  t += 120 // the double tap's second touch
  fireEvent.click(screen.getByRole('radio', { name: /Bodyweight only/, hidden: true }), {
    detail: 1,
  })
  expect(checked()).toEqual(['Different gymFull equipment'])
  t += SHEET_GUARD_MS // a deliberate tap, after looking
  fireEvent.click(screen.getByRole('radio', { name: /Bodyweight only/, hidden: true }), {
    detail: 1,
  })
  expect(checked()).toEqual(['Bodyweight onlyHotel room, park, living room'])
})

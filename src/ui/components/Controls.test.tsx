import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Choice } from './Controls.tsx'

const OPTIONS = [
  { value: 'muscle', label: 'Build muscle', sub: 'Size and shape' },
  { value: 'strength', label: 'Get stronger', sub: 'Heavier squat, bench, deadlift' },
] as const

test('option cards keep their names; the check ring is decoration only', () => {
  const onChange = vi.fn()
  render(<Choice label="Goal" look="card" options={OPTIONS} value="muscle" onChange={onChange} />)
  const chosen = screen.getByRole('radio', { name: /^Build muscle\s*Size and shape$/ })
  expect(chosen.getAttribute('aria-checked')).toBe('true')
  // The ring and its check are hidden from assistive tech, so the radio's name is unchanged.
  const mark = chosen.querySelector('[aria-hidden="true"]')
  expect(mark).not.toBeNull()
  expect(mark?.textContent).toBe('')
  fireEvent.click(screen.getByRole('radio', { name: /Get stronger/ }))
  expect(onChange).toHaveBeenCalledWith('strength')
})

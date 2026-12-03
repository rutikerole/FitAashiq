// The duel card's code cannot load (an old tab after an update, or offline before install): the
// button says so the way every card does (cardGone), and opens nothing.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Duel } from '../../core/stats/duel.ts'
import { ToastContext } from '../components/toastContext.ts'

const cardGone = vi.fn((card: string) => Promise.resolve(`${card} abhi load nahi hua.`))
vi.mock('../../app/chunks.ts', () => ({ cardGone: (c: string) => cardGone(c) }))
vi.mock('./DuelCardSheet.tsx', () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})
const { DuelButton } = await import('./DuelButton.tsx')

const duel: Duel = {
  metric: 'e1rm',
  then: { sessionId: 'a', at: 1, value: 50, set: { kg: 40, reps: 8, sec: null } },
  now: { sessionId: 'b', at: 2, value: 60, set: { kg: 50, reps: 6, sec: null } },
  gain: 20,
  sameWeekday: false,
}

test('a card that cannot load is told kindly, through cardGone', async () => {
  const toast = vi.fn()
  render(
    <ToastContext value={toast}>
      <DuelButton exerciseId="barbell-bench-press" duel={duel} units="metric">
        Duel card banao
      </DuelButton>
    </ToastContext>,
  )
  const button = screen.getByRole('button', { name: 'Duel card banao' })
  fireEvent.click(button)
  await waitFor(() => {
    expect(toast).toHaveBeenCalledWith('Duel card abhi load nahi hua.', 'plain')
  })
  expect(cardGone).toHaveBeenCalledWith('Duel card')
  expect(screen.queryByRole('heading', { name: 'Duel card' })).toBeNull()
  expect(button.getAttribute('aria-busy')).toBe('false')
})

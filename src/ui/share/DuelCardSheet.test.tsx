import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Duel } from '../../core/stats/duel.ts'
import { ToastContext } from '../components/toastContext.ts'
import type { ShareEnv } from './deliver.ts'
import type { DuelCardInput } from './duelCard.ts'

// jsdom has no 2D canvas: the drawing is tested in duelCard/duelDraw tests; here the sheet.
const renderDuel = vi.fn<(canvas: HTMLCanvasElement, input: DuelCardInput) => Promise<void>>()
const canvasToPng = vi.fn<(canvas: HTMLCanvasElement) => Promise<Blob>>()
vi.mock('./duelDraw.ts', () => ({
  renderDuel: (c: HTMLCanvasElement, i: DuelCardInput) => renderDuel(c, i),
}))
vi.mock('./render.ts', () => ({
  canvasToPng: (c: HTMLCanvasElement) => canvasToPng(c),
}))
const { DuelCardSheet } = await import('./DuelCardSheet.tsx')
const { DuelButton } = await import('./DuelButton.tsx')
const { duelCardInput } = await import('./duelInput.ts')

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 7).getTime()
const duel: Duel = {
  metric: 'kg',
  then: { sessionId: 'a', at: at(2025, 12, 2), value: 20, set: { kg: 20, reps: 10, sec: null } },
  now: { sessionId: 'b', at: at(2026, 12, 1), value: 25, set: { kg: 25, reps: 8, sec: null } },
  gain: 25,
  sameWeekday: true,
}

beforeEach(() => {
  renderDuel.mockReset().mockResolvedValue(undefined)
  canvasToPng.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
})

describe('DuelCardSheet', () => {
  test('draws the lift, per hand, in pounds; previews it; downloads a named PNG', async () => {
    const download = vi.fn()
    const env: ShareEnv = { download }
    const toast = vi.fn()
    render(
      <ToastContext value={toast}>
        <DuelCardSheet
          input={duelCardInput('db-curl', duel, 'imperial')}
          at={duel.now.at}
          onClose={vi.fn()}
          env={env}
        />
      </ToastContext>,
    )
    expect(screen.getByRole('heading', { name: 'Duel card' })).toBeTruthy()
    await waitFor(() => {
      expect(renderDuel).toHaveBeenCalled()
    })
    const input = renderDuel.mock.calls[0]?.[1]
    expect(input?.exercise).toBe('Dumbbell Curl')
    expect(input?.text.now.small.shown).toBe('55.1 lb/haath')
    expect(
      screen.getByRole('img', {
        name: 'Purana Tu vs Naya Tu card: Dumbbell Curl. Purana tu, 2 Dec 2025: 44.1 lb per hand, from 44.1 × 10. Naya tu, 1 Dec 2026: 55.1 lb per hand, from 55.1 × 8. +25% heavier, same Tuesday.',
      }),
    ).toBeTruthy()
    const button = screen.getByRole('button', { name: 'PNG download karo' })
    await waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBe('false')
    })
    fireEvent.click(button)
    await waitFor(() => {
      expect(download).toHaveBeenCalledTimes(1)
    })
    const file = download.mock.calls[0]?.[0] as File
    expect(file.name).toBe('fitaashiq-2026-12-01-duel-dumbbell-curl.png')
    expect(file.type).toBe('image/png')
  })
})

describe('DuelButton', () => {
  test('loads the sheet on the first tap, and closes it', async () => {
    render(
      <ToastContext value={vi.fn()}>
        <DuelButton exerciseId="barbell-bench-press" duel={duel} units="metric">
          Duel card banao
        </DuelButton>
      </ToastContext>,
    )
    expect(screen.queryByRole('heading', { name: 'Duel card' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Duel card banao' }))
    expect(await screen.findByRole('heading', { name: 'Duel card' })).toBeTruthy()
    await waitFor(() => {
      expect(renderDuel.mock.calls[0]?.[1].exercise).toBe('Barbell Bench Press')
    })
    fireEvent.click(screen.getByRole('button', { name: /close|band/i }))
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Duel card' })).toBeNull()
    })
  })
})

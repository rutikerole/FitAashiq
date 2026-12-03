import { describe, expect, test, vi } from 'vitest'
import type { DuelCardInput, DuelLayout } from './duelCard.ts'
import { drawDuel, renderDuel, type DuelCtx } from './duelDraw.ts'

/** A context that records each call with the dash and stroke state at that moment. */
function recorder() {
  const calls: { fn: string; args: unknown[]; dash: number[]; strokeStyle: unknown }[] = []
  let dash: number[] = []
  const state: Record<string, unknown> = { strokeStyle: '' }
  const saved: number[][] = []
  const rec =
    (fn: string) =>
    (...args: unknown[]) => {
      calls.push({ fn, args, dash, strokeStyle: state.strokeStyle })
    }
  const target: Record<string, unknown> = {
    save: () => saved.push(dash),
    restore: () => {
      dash = saved.pop() ?? []
    },
    setLineDash: (d: number[]) => {
      dash = d
    },
    setTransform: rec('setTransform'),
    translate: rec('translate'),
    rotate: rec('rotate'),
    beginPath: rec('beginPath'),
    moveTo: rec('moveTo'),
    arcTo: rec('arcTo'),
    closePath: rec('closePath'),
    fill: rec('fill'),
    stroke: rec('stroke'),
    fillRect: rec('fillRect'),
    fillText: rec('fillText'),
    measureText: (t: string) => ({ width: t.length * 10 }),
  }
  const ctx = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : state[k]),
    set: (_t, k: string, v: unknown) => {
      state[k] = v
      return true
    },
    has: (t, k: string) => k in t || k in state,
  }) as unknown as DuelCtx
  return { ctx, calls }
}

const layout: DuelLayout = {
  width: 1080,
  height: 1920,
  figures: { then: { x: 0, y: 0, w: 1, h: 1 }, now: { x: 0, y: 0, w: 1, h: 1 } },
  ops: [
    { op: 'fill', color: '#000000' },
    {
      op: 'dash',
      d: 'M0 0L10 0',
      m: [2, 0, 0, 2, 5, 6],
      color: 'rgba(1, 2, 3, 0.5)',
      width: 1.5,
      dash: [5, 4],
      tag: 'body',
    },
    { op: 'path', d: 'M0 0L10 10', m: [1, 0, 0, 1, 0, 0], fill: '#ff3d6e', tag: 'chest_mid' },
  ],
}

describe('drawDuel', () => {
  test('a dash op strokes its path dashed, in its own space; the dash never leaks', () => {
    const { ctx, calls } = recorder()
    const made: string[] = []
    drawDuel(ctx, layout, (d) => {
      made.push(d)
      return { d } as unknown as Path2D
    })
    const stroke = calls.find((c) => c.fn === 'stroke')
    expect(stroke?.dash).toEqual([5, 4])
    expect(stroke?.strokeStyle).toBe('rgba(1, 2, 3, 0.5)')
    expect(stroke?.args[0]).toEqual({ d: 'M0 0L10 0' })
    expect(calls.find((c) => c.fn === 'setTransform')?.args).toEqual([2, 0, 0, 2, 5, 6])
    // The story ops still go through draw.ts: the fill paints the card, the path fills undashed.
    expect(calls.some((c) => c.fn === 'fillRect')).toBe(true)
    const fill = calls.find((c) => c.fn === 'fill')
    expect(fill?.dash).toEqual([])
    expect(made).toEqual(['M0 0L10 0', 'M0 0L10 10'])
  })

  test('a path used twice is parsed once', () => {
    const { ctx } = recorder()
    const make = vi.fn((d: string) => ({ d }) as unknown as Path2D)
    const op = layout.ops[1]
    if (!op) throw new Error('no op')
    drawDuel(ctx, { ...layout, ops: [op, op] }, make)
    expect(make).toHaveBeenCalledTimes(1)
  })
})

describe('renderDuel', () => {
  test('a canvas without a 2D context is an error, never a blank card', async () => {
    const canvas = document.createElement('canvas')
    vi.spyOn(canvas, 'getContext').mockReturnValue(null)
    const input: DuelCardInput = {
      exercise: 'Pull-up',
      heat: {},
      text: {
        then: {
          date: '1 Dec 2025',
          set: '6',
          small: { shown: 'reps', spoken: 'reps' },
          value: { shown: '6 reps', spoken: '6 reps' },
        },
        now: {
          date: '1 Dec 2026',
          set: '9',
          small: { shown: 'reps', spoken: 'reps' },
          value: { shown: '9 reps', spoken: '9 reps' },
        },
        percent: '+50%',
        word: 'more reps',
        weekday: null,
      },
    }
    await expect(renderDuel(canvas, input)).rejects.toThrow('Canvas 2D is not available')
    expect([canvas.width, canvas.height]).toEqual([1080, 1920])
  })
})

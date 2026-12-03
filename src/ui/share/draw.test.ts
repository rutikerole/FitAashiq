// @vitest-environment node
import { describe, expect, test, vi } from 'vitest'
import { canvasMeasure, drawOp, drawStory, paintOf, prng, rgba, type Ctx } from './draw.ts'
import { layoutStory, type Measure, type StoryInput, type StoryLayout } from './story.ts'

/** A canvas context that records what is drawn, in order, with the state at each draw. */
function recorder(opts: { letterSpacing?: boolean } = {}) {
  const calls: { fn: string; args: unknown[]; state: Record<string, unknown> }[] = []
  const stops: [number, string][] = []
  const state: Record<string, unknown> = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    globalAlpha: 1,
  }
  if (opts.letterSpacing !== false) state.letterSpacing = '0px'
  const saved: Record<string, unknown>[] = []
  const rec =
    (fn: string) =>
    (...args: unknown[]) => {
      calls.push({ fn, args, state: { ...state } })
    }
  const ctx = new Proxy(
    {
      save: () => {
        saved.push({ ...state })
        calls.push({ fn: 'save', args: [], state: { ...state } })
      },
      restore: () => {
        Object.assign(state, saved.pop())
        calls.push({ fn: 'restore', args: [], state: { ...state } })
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
      measureText: (text: string) => ({ width: text.length * 10 }),
      createLinearGradient: (...args: unknown[]) => {
        calls.push({ fn: 'createLinearGradient', args, state: { ...state } })
        return {
          addColorStop: (o: number, c: string) => {
            stops.push([o, c])
          },
        }
      },
      createRadialGradient: (...args: unknown[]) => {
        calls.push({ fn: 'createRadialGradient', args, state: { ...state } })
        return {
          addColorStop: (o: number, c: string) => {
            stops.push([o, c])
          },
        }
      },
    },
    {
      get: (target, key: string) =>
        key in target ? (target as Record<string, unknown>)[key] : state[key],
      set: (_t, key: string, value: unknown) => {
        state[key] = value
        return true
      },
      has: (target, key: string) => key in target || key in state,
    },
  ) as unknown as Ctx
  return { ctx, calls, stops, state }
}

const measure: Measure = (text, font) => text.length * font.size * 0.5
const input: StoryInput = {
  kicker: 'Date poori hui',
  title: 'Lower A',
  date: 'Friday, 20 November 2026',
  stats: [
    { label: 'Time', value: '50:00' },
    { label: 'Sets', value: '17' },
    { label: 'Reps', value: '412' },
  ],
  prs: [{ name: 'Leg Press', value: '100 kg' }],
  equivalent: { icon: 'bat', text: 'Aaj tumne 3.4 T20 innings jitne reps maare', note: null },
  love: 'Mohabbat nibhayi.',
  heat: { quads: 1.3, glute_max: 0.9 },
}

describe('helpers', () => {
  test('rgba converts a token hex', () => {
    expect(rgba('#ff3d6e', 0.5)).toBe('rgba(255, 61, 110, 0.5)')
    expect(rgba('#000000', 0)).toBe('rgba(0, 0, 0, 0)')
  })

  test('prng is deterministic and in [0, 1)', () => {
    const a = prng(29)
    const b = prng(29)
    const xs = Array.from({ length: 50 }, () => a())
    expect(xs).toEqual(Array.from({ length: 50 }, () => b()))
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
    expect(prng(30)()).not.toBe(prng(29)())
  })

  test('canvasMeasure measures with the font and letter spacing it will draw with', () => {
    const { ctx, state } = recorder()
    const m = canvasMeasure(ctx)
    expect(m('abc', { family: 'display', weight: 800, size: 40 }, 6)).toBe(30)
    expect(state.font).toBe('800 40px "Bricolage Grotesque", system-ui, sans-serif')
    expect(state.letterSpacing).toBe('6px')
  })

  test('without canvas letter spacing (older engines), measuring and drawing still work', () => {
    const { ctx, calls, state } = recorder({ letterSpacing: false })
    expect(canvasMeasure(ctx)('ab', { family: 'love', weight: 400, size: 10 }, 4)).toBe(20)
    expect('letterSpacing' in state).toBe(false)
    drawStory(ctx, layoutStory(input, measure), () => ({}) as Path2D)
    expect(calls.some((c) => c.fn === 'fillText')).toBe(true)
  })
})

describe('drawStory', () => {
  const layout: StoryLayout = layoutStory(input, measure)

  test('draws every text op once, in its font, colour and alignment', () => {
    const { ctx, calls } = recorder()
    drawStory(ctx, layout, () => ({}) as Path2D)
    const drawn = calls.filter((c) => c.fn === 'fillText')
    const ops = layout.ops.filter((o) => o.op === 'text')
    expect(drawn.map((c) => c.args[0])).toEqual(ops.map((o) => o.text))
    const title = drawn.find((c) => c.args[0] === 'Lower A')
    expect(title?.state.font).toMatch(/^800 \d+px "Bricolage Grotesque"/)
    expect(title?.state.shadowBlur).toBe(60)
    const love = drawn.find((c) => String(c.args[0]).startsWith('“'))
    expect(love?.state.font).toMatch(/^italic 400 \d+px "Instrument Serif"/)
    expect(love?.state.textAlign).toBe('center')
  })

  test('every op is wrapped in save/restore, so no state leaks between ops', () => {
    const { ctx, calls } = recorder()
    drawStory(ctx, layout, () => ({}) as Path2D)
    expect(calls.filter((c) => c.fn === 'save')).toHaveLength(layout.ops.length)
    expect(calls.filter((c) => c.fn === 'restore')).toHaveLength(layout.ops.length)
  })

  test('parses each distinct path once and paints figure regions with transforms', () => {
    const { ctx, calls } = recorder()
    const make = vi.fn((d: string) => ({ d }) as unknown as Path2D)
    drawStory(ctx, layout, make)
    const ds = layout.ops.flatMap((o) => (o.op === 'path' ? [o.d] : []))
    expect(make).toHaveBeenCalledTimes(new Set(ds).size)
    const transforms = calls.filter((c) => c.fn === 'setTransform')
    expect(transforms).toHaveLength(ds.length)
    // Regions are filled and grooved (stroked) in black.
    const strokes = calls.filter((c) => c.fn === 'stroke' && c.state.strokeStyle === '#000000')
    expect(strokes.length).toBeGreaterThan(0)
  })

  test('paints the background glows as radial gradients and the grain deterministically', () => {
    const a = recorder()
    const b = recorder()
    drawStory(a.ctx, layout, () => ({}) as Path2D)
    drawStory(b.ctx, layout, () => ({}) as Path2D)
    expect(a.calls.filter((c) => c.fn === 'createRadialGradient')).toHaveLength(3)
    expect(a.stops[0]).toEqual([0, 'rgba(255, 61, 110, 0.32)'])
    const rects = (r: typeof a) => r.calls.filter((c) => c.fn === 'fillRect').map((c) => c.args)
    expect(rects(a)).toEqual(rects(b))
  })

  test('rotates the stamp about its centre', () => {
    const { ctx, calls } = recorder()
    drawStory(ctx, layout, () => ({}) as Path2D)
    const rotations = calls.filter((c) => c.fn === 'rotate').map((c) => c.args[0])
    expect(rotations).toContain((-5 * Math.PI) / 180)
  })
})

describe("paints (the shaadi card's foil)", () => {
  test('a colour is used as is; a linear gradient is made with its stops', () => {
    const { ctx, calls, stops } = recorder()
    expect(paintOf(ctx, '#ff3d6e')).toBe('#ff3d6e')
    paintOf(ctx, {
      linear: [0, 10, 100, 20],
      stops: [
        [0, '#a86f12'],
        [1, '#ffd27a'],
      ],
    })
    expect(calls.find((c) => c.fn === 'createLinearGradient')?.args).toEqual([0, 10, 100, 20])
    expect(stops).toEqual([
      [0, '#a86f12'],
      [1, '#ffd27a'],
    ])
  })

  test('a line drawing with no fill keeps its glow and gets round caps', () => {
    const { ctx, calls } = recorder()
    drawOp(
      ctx,
      {
        op: 'path',
        d: 'M0 0h10',
        m: [1, 0, 0, 1, 0, 0],
        fill: null,
        stroke: { color: '#ff3d6e', width: 3 },
        shadow: { color: 'rgba(255, 61, 110, 0.6)', blur: 18 },
        tag: 'icon:bat',
      },
      { width: 10, height: 10 },
      () => ({}) as Path2D,
    )
    const stroke = calls.find((c) => c.fn === 'stroke')
    expect(stroke?.state).toMatchObject({
      shadowBlur: 18,
      lineCap: 'round',
      strokeStyle: '#ff3d6e',
    })
  })
})

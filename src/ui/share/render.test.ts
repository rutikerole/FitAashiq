import { describe, expect, test, vi } from 'vitest'
import { canvasToPng, loadStoryFonts, renderStory } from './render.ts'
import type { StoryInput } from './story.ts'

function fontSet(load: (font: string) => Promise<FontFace[]>) {
  const spy = vi.fn(load)
  return { spy, fonts: { load: spy, ready: Promise.resolve() } as unknown as FontFaceSet }
}

describe('loadStoryFonts', () => {
  test('loads both self-hosted faces (display and the love serif) before drawing', async () => {
    const { spy, fonts } = fontSet(() => Promise.resolve([]))
    expect(await loadStoryFonts(fonts)).toBe(0)
    const asked = spy.mock.calls.map(([f]) => f)
    expect(asked.some((f) => f.includes('"Bricolage Grotesque"'))).toBe(true)
    expect(asked.some((f) => f.startsWith('italic') && f.includes('"Instrument Serif"'))).toBe(true)
  })

  test('a face that fails to load does not cost the person the card', async () => {
    const { fonts } = fontSet((f) =>
      f.includes('Instrument Serif')
        ? Promise.reject(new DOMException('font failed', 'NetworkError'))
        : Promise.resolve([]),
    )
    await expect(loadStoryFonts(fonts)).resolves.toBe(1)
  })

  test('no font API (an old engine): nothing to wait for', async () => {
    expect(await loadStoryFonts(undefined)).toBe(0)
  })
})

describe('renderStory and canvasToPng', () => {
  const input: StoryInput = {
    kicker: 'Date poori hui',
    title: 'Upper A',
    date: 'Monday, 1 December 2026',
    stats: [],
    prs: [],
    equivalent: null,
    love: null,
    heat: {},
  }

  test('a canvas without a 2D context is an error, never a blank card', async () => {
    const canvas = document.createElement('canvas')
    vi.spyOn(canvas, 'getContext').mockReturnValue(null)
    await expect(renderStory(canvas, input)).rejects.toThrow('Canvas 2D is not available')
    expect([canvas.width, canvas.height]).toEqual([1080, 1920])
  })

  test('turns the canvas into a PNG blob, or says it could not', async () => {
    const canvas = document.createElement('canvas')
    const png = new Blob(['x'], { type: 'image/png' })
    const toBlob = vi
      .spyOn(canvas, 'toBlob')
      .mockImplementationOnce((cb) => {
        cb(png)
      })
      .mockImplementationOnce((cb) => {
        cb(null)
      })
    await expect(canvasToPng(canvas)).resolves.toBe(png)
    expect(toBlob.mock.calls[0]?.[1]).toBe('image/png')
    await expect(canvasToPng(canvas)).rejects.toThrow('could not be turned into a PNG')
  })
})

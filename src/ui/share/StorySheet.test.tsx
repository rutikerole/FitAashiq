import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastContext } from '../components/toastContext.ts'
import type { ShareEnv } from './deliver.ts'
import type { StoryInput } from './story.ts'

// jsdom has no 2D canvas: the drawing is tested in story/draw tests; here the sheet's behaviour.
const renderStory = vi.fn<(canvas: HTMLCanvasElement, input: StoryInput) => Promise<void>>()
const canvasToPng = vi.fn<(canvas: HTMLCanvasElement) => Promise<Blob>>()
vi.mock('./render.ts', () => ({
  renderStory: (c: HTMLCanvasElement, i: StoryInput) => renderStory(c, i),
  canvasToPng: (c: HTMLCanvasElement) => canvasToPng(c),
}))
const { StorySheet } = await import('./StorySheet.tsx')

const input: StoryInput = {
  kicker: 'Date poori hui',
  title: 'Lower A',
  date: 'Friday, 20 November 2026',
  stats: [{ label: 'Sets', value: '17' }],
  prs: [],
  equivalent: null,
  love: null,
  heat: {},
}
const AT = new Date(2026, 10, 20, 7, 0).getTime()

beforeEach(() => {
  renderStory.mockReset().mockResolvedValue(undefined)
  canvasToPng.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
  // jsdom's <dialog> has no showModal; the Sheet falls back to the open attribute.
})

function mount(env: ShareEnv, onClose = vi.fn()) {
  const toast = vi.fn()
  render(
    <ToastContext value={toast}>
      <StorySheet
        input={input}
        at={AT}
        description="Story card: Lower A"
        onClose={onClose}
        env={env}
      />
    </ToastContext>,
  )
  return { toast, onClose }
}

describe('StorySheet', () => {
  test('renders the card into the preview, then offers sharing the PNG file', async () => {
    const share = vi.fn(() => Promise.resolve())
    const env: ShareEnv = { canShare: () => true, share, download: vi.fn() }
    const { toast, onClose } = mount(env)
    expect(screen.getByRole('status').textContent).toBe('Card ban raha hai…')
    expect(screen.getByRole('img', { name: 'Story card: Lower A' })).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Share karo' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    await waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBe('false')
    })
    expect(renderStory).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), input)
    expect(screen.getByRole('status').textContent).toMatch(/1080 × 1920 PNG/)
    fireEvent.click(button)
    await waitFor(() => {
      expect(share).toHaveBeenCalledTimes(1)
    })
    const [{ files }] = share.mock.calls[0] as unknown as [{ files: File[] }]
    expect(files[0]?.name).toBe('fitaashiq-2026-11-20-lower-a.png')
    expect(files[0]?.type).toBe('image/png')
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
    expect(toast).toHaveBeenCalledWith('Story chali gayi. Pyaar phailao!', 'love')
  })

  test('where files can’t be shared, the download is the main button', async () => {
    const download = vi.fn()
    const { toast } = mount({ download })
    const button = await screen.findByRole('button', { name: 'PNG download karo' })
    await waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBe('false')
    })
    expect(screen.queryByRole('button', { name: 'Share karo' })).toBeNull()
    fireEvent.click(button)
    await waitFor(() => {
      expect(download).toHaveBeenCalledTimes(1)
    })
    expect(toast).toHaveBeenCalledWith('PNG download ho gaya.', 'plain')
  })

  test('a failed share falls back to a download and says so; a cancel does nothing', async () => {
    const download = vi.fn()
    const share = vi
      .fn<(d: ShareData) => Promise<void>>()
      .mockRejectedValueOnce(new DOMException('x', 'AbortError'))
      .mockRejectedValueOnce(new DOMException('x', 'NotAllowedError'))
    const { toast, onClose } = mount({ canShare: () => true, share, download })
    const button = screen.getByRole('button', { name: 'Share karo' })
    await waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBe('false')
    })
    fireEvent.click(button)
    await waitFor(() => {
      expect(share).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBe('false')
    })
    expect(toast).not.toHaveBeenCalled()
    expect(download).not.toHaveBeenCalled()
    fireEvent.click(button)
    await waitFor(() => {
      expect(download).toHaveBeenCalledTimes(1)
    })
    expect(toast).toHaveBeenCalledWith(
      'Share nahi ho paaya, isliye PNG download kar diya.',
      'plain',
    )
    expect(onClose).not.toHaveBeenCalled()
  })

  test('nothing is shared before the card exists', () => {
    renderStory.mockReturnValue(new Promise(() => undefined))
    const share = vi.fn(() => Promise.resolve())
    mount({ canShare: () => true, share, download: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: 'Share karo' }))
    expect(share).not.toHaveBeenCalled()
  })

  test('a card that can’t be drawn says why, instead of a blank preview', async () => {
    renderStory.mockRejectedValue(new Error('Canvas 2D is not available'))
    mount({ download: vi.fn() })
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'Card nahi ban paaya (Canvas 2D is not available). Band karke dobara try karo.',
      )
    })
    expect(
      screen.getByRole('button', { name: 'PNG download karo' }).getAttribute('aria-disabled'),
    ).toBe('true')
  })
})

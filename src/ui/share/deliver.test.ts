import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  browserShareEnv,
  canShareFile,
  deliver,
  downloadFile,
  storyFileName,
  type ShareEnv,
} from './deliver.ts'

const png = () => new File([new Uint8Array([137, 80, 78, 71])], 'card.png', { type: 'image/png' })

function env(overrides: Partial<ShareEnv> = {}) {
  const download = vi.fn<(file: File) => void>()
  return { download, ...overrides } satisfies ShareEnv
}

afterEach(() => {
  vi.useRealTimers()
})

describe('canShareFile (Web Share Level 2)', () => {
  test('needs both share and canShare, and canShare to accept the file', () => {
    const file = png()
    expect(canShareFile(file, {})).toBe(false)
    expect(canShareFile(file, { canShare: () => true })).toBe(false)
    expect(canShareFile(file, { share: () => Promise.resolve() })).toBe(false)
    expect(canShareFile(file, { canShare: () => false, share: () => Promise.resolve() })).toBe(
      false,
    )
    const canShare = vi.fn(() => true)
    expect(canShareFile(file, { canShare, share: () => Promise.resolve() })).toBe(true)
    expect(canShare).toHaveBeenCalledWith({ files: [file] })
  })

  test('an engine that throws on an unknown `files` member counts as “can’t”', () => {
    expect(
      canShareFile(png(), {
        canShare: () => {
          throw new TypeError('files')
        },
        share: () => Promise.resolve(),
      }),
    ).toBe(false)
  })
})

describe('deliver', () => {
  test('shares the file itself, with nothing else attached', async () => {
    const share = vi.fn(() => Promise.resolve())
    const e = env({ canShare: () => true, share })
    const file = png()
    expect(await deliver(file, 'share', e)).toEqual({ kind: 'shared' })
    expect(share).toHaveBeenCalledWith({ files: [file] })
    expect(e.download).not.toHaveBeenCalled()
  })

  test('closing the share sheet is a cancel: no download, no error', async () => {
    const e = env({
      canShare: () => true,
      share: () => Promise.reject(new DOMException('cancelled', 'AbortError')),
    })
    expect(await deliver(png(), 'share', e)).toEqual({ kind: 'cancelled' })
    expect(e.download).not.toHaveBeenCalled()
  })

  test('a share that fails for another reason falls back to a download, and says so', async () => {
    const e = env({
      canShare: () => true,
      share: () => Promise.reject(new DOMException('no gesture', 'NotAllowedError')),
    })
    const file = png()
    expect(await deliver(file, 'share', e)).toEqual({ kind: 'downloaded', fallback: true })
    expect(e.download).toHaveBeenCalledWith(file)
  })

  test('a browser that can’t share files downloads instead', async () => {
    const e = env()
    expect(await deliver(png(), 'share', e)).toEqual({ kind: 'downloaded', fallback: true })
    expect(e.download).toHaveBeenCalledTimes(1)
  })

  test('asking for a download downloads, even where sharing works', async () => {
    const share = vi.fn(() => Promise.resolve())
    const e = env({ canShare: () => true, share })
    expect(await deliver(png(), 'download', e)).toEqual({ kind: 'downloaded', fallback: false })
    expect(share).not.toHaveBeenCalled()
  })
})

describe('downloadFile', () => {
  test('clicks a hidden link to an object URL named after the file, then cleans up', () => {
    vi.useFakeTimers()
    const create = vi.fn(() => 'blob:fitaashiq/1')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const clicked: HTMLAnchorElement[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this)
    })
    const file = new File(['x'], 'fitaashiq-2026-12-03-lower-a.png', { type: 'image/png' })
    downloadFile(file)
    expect(create).toHaveBeenCalledWith(file)
    expect(click).toHaveBeenCalledTimes(1)
    expect(clicked[0]?.download).toBe('fitaashiq-2026-12-03-lower-a.png')
    expect(clicked[0]?.href).toBe('blob:fitaashiq/1')
    expect(clicked[0]?.hidden).toBe(true)
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(revoke).toHaveBeenCalledWith('blob:fitaashiq/1')
  })
})

describe('browserShareEnv', () => {
  test('uses the navigator’s share when it has one, bound to it', async () => {
    const share = vi.fn(() => Promise.resolve())
    const nav = { canShare: vi.fn(() => true), share } as unknown as Navigator
    const e = browserShareEnv(nav)
    const file = png()
    expect(e.canShare?.({ files: [file] })).toBe(true)
    await e.share?.({ files: [file] })
    expect(share).toHaveBeenCalledWith({ files: [file] })
  })

  test('has no share where the navigator has none', () => {
    const e = browserShareEnv({} as Navigator)
    expect(e.canShare).toBeUndefined()
    expect(e.share).toBeUndefined()
    expect(typeof e.download).toBe('function')
  })
})

describe('storyFileName', () => {
  test('dates the file in local time and slugs the day name', () => {
    const at = new Date(2026, 11, 3, 23, 30).getTime()
    expect(storyFileName(at, 'Lower A')).toBe('fitaashiq-2026-12-03-lower-a.png')
    expect(storyFileName(at, 'Full body B')).toBe('fitaashiq-2026-12-03-full-body-b.png')
    expect(storyFileName(at, '!!!')).toBe('fitaashiq-2026-12-03.png')
  })
})

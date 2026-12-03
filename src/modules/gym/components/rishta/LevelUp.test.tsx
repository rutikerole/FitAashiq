// The ceremony's card (ADR-027): "Rishta card banao" opens the card sheet on top of the ceremony,
// which waits while it is open and keeps every one of its own rules (rishta.test.tsx).
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { rishta } from '../../../../core/engine/rishta.ts'
import type { RishtaCardSheetProps } from '../../../../ui/share/RishtaCardSheet.tsx'
import { ToastContext } from '../../../../ui/components/toastContext.ts'

const opened: RishtaCardSheetProps[] = []
/** What reading the card's code throws (null: it loads). */
let failImport: Error | null = null
const STALE = new Error('Failed to fetch dynamically imported module')
function FakeSheet(props: RishtaCardSheetProps) {
  opened.push(props)
  return (
    <dialog open aria-label="Card sheet">
      <button type="button" onClick={props.onClose}>
        Close card
      </button>
    </dialog>
  )
}
// What a card that cannot load says (mid-workout, offline, reload once) is chunks.ts's to decide.
// Which errors are a stale chunk is chunks.ts's real rule.
const { gone } = vi.hoisted(() => ({
  gone: vi.fn((card: string) => Promise.resolve(`gone: ${card}`)),
}))
vi.mock('../../../../app/chunks.ts', async (actual) => ({
  ...(await actual<typeof import('../../../../app/chunks.ts')>()),
  cardGone: (card: string) => gone(card),
}))
vi.mock('../../../../ui/share/RishtaCardSheet.tsx', () => ({
  // A chunk that cannot load rejects the import; reading the export stands in for that here.
  get RishtaCardSheet() {
    if (failImport) throw failImport
    return FakeSheet
  },
}))
const { LEVEL_UP_MS, LevelUp } = await import('./LevelUp.tsx')

const START = rishta({
  sessions: [],
  sets: [],
  goal: 3,
  paused: new Set(),
  noEstimate: () => false,
  now: Date.now(),
})

beforeEach(() => {
  opened.length = 0
  failImport = null
  gone.mockClear()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

async function tapCard(name: RegExp | string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
    await vi.dynamicImportSettled()
  })
}

describe('the ceremony’s card button', () => {
  test('says what it makes: a Rishta card, and at Saat Janam a shaadi card', () => {
    const a = render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Rishta card banao' })).toBeTruthy()
    a.unmount()
    render(<LevelUp rishta={START} level={7} onShown={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Shaadi card banao' })).toBeTruthy()
    // The big numeral is decoration: the heading and "Level 7 of 7" say it in words.
    expect(screen.getByText('7', { selector: 'span' }).getAttribute('aria-hidden')).toBe('true')
  })

  test('the sheet opens on the card the button names: the level card below Saat Janam', async () => {
    // The anniversary also offers the shaadi card from level 2 on; "Rishta card banao" must
    // still open on the Rishta (level) card, and "Shaadi card banao" on the shaadi card.
    for (const level of [2, 3, 4, 5, 6]) {
      const a = render(<LevelUp rishta={START} level={level} onShown={vi.fn()} onDone={vi.fn()} />)
      await tapCard('Rishta card banao')
      expect(opened.at(-1)).toMatchObject({ level, opensOn: 'level' })
      a.unmount()
    }
    render(<LevelUp rishta={START} level={7} onShown={vi.fn()} onDone={vi.fn()} />)
    await tapCard('Shaadi card banao')
    expect(opened.at(-1)).toMatchObject({ level: 7, opensOn: 'shaadi' })
  })

  test('opens the card sheet for this level; the ceremony waits under it, then times out afresh', async () => {
    const onDone = vi.fn()
    render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={onDone} />)
    vi.advanceTimersByTime(LEVEL_UP_MS - 1000)
    await tapCard('Rishta card banao')
    expect(opened.at(-1)).toMatchObject({ rishta: START, level: 2 })
    expect(screen.getByRole('dialog', { name: 'Card sheet' })).toBeTruthy()
    // Making a card takes as long as it takes: the ceremony never leaves from under the sheet.
    vi.advanceTimersByTime(LEVEL_UP_MS * 5)
    expect(onDone).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close card' }))
    expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
    // Back to the ceremony, with a whole LEVEL_UP_MS again.
    vi.advanceTimersByTime(LEVEL_UP_MS - 1)
    expect(onDone).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  test('Esc on the card sheet closes the sheet, not the ceremony', async () => {
    const onDone = vi.fn()
    render(<LevelUp rishta={START} level={3} onShown={vi.fn()} onDone={onDone} />)
    await tapCard('Rishta card banao')
    fireEvent(
      screen.getByRole('dialog', { name: 'Card sheet' }),
      new Event('cancel', { cancelable: true, bubbles: true }),
    )
    expect(onDone).not.toHaveBeenCalled()
    // Esc on the ceremony itself still dismisses it.
    fireEvent(
      document.querySelector('dialog[aria-labelledby]') as HTMLDialogElement,
      new Event('cancel', { cancelable: true }),
    )
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  test('a card that cannot load says so, and the ceremony carries on as before', async () => {
    // The card's chunk is gone (an old tab after an update, or offline before install).
    failImport = STALE
    const toast = vi.fn()
    const onDone = vi.fn()
    render(
      <ToastContext value={toast}>
        <LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={onDone} />
      </ToastContext>,
    )
    await tapCard('Rishta card banao')
    // The words come from the shared stale-chunk rules (src/app/staleCard.test.tsx).
    expect(toast).toHaveBeenCalledWith('gone: Rishta card', 'plain')
    expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
    vi.advanceTimersByTime(LEVEL_UP_MS)
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

test('a genuine error in the card’s code is said kindly, with no stale-chunk reload (pass 86)', async () => {
  failImport = new TypeError("Cannot read properties of undefined (reading 'level')")
  const toast = vi.fn()
  render(
    <ToastContext value={toast}>
      <LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={vi.fn()} />
    </ToastContext>,
  )
  await tapCard('Rishta card banao')
  expect(toast).toHaveBeenCalledWith(
    "Rishta card nahi khula (Cannot read properties of undefined (reading 'level')). Dobara try karo.",
    'plain',
  )
  expect(gone).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
})

// "Shaadi card banao" in the Rishta sheet (ADR-027): the level-up ceremony never fires on the
// first date's anniversary, so the sheet is where the shaadi card is offered, at Saat Janam and
// from the anniversary on. It opens the ceremony's own card sheet, loaded on tap.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { LEVELS, rishta, type Rishta } from '../../../../core/engine/rishta.ts'
import { ToastContext } from '../../../../ui/components/toastContext.ts'
import type { RishtaCardSheetProps } from '../../../../ui/share/RishtaCardSheet.tsx'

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
const { RishtaSheet } = await import('./RishtaSheet.tsx')

const DAY = 86_400_000
const START = rishta({
  sessions: [],
  sets: [],
  goal: 3,
  paused: new Set(),
  noEstimate: () => false,
  now: Date.now(),
})
const top = LEVELS[LEVELS.length - 1]
/** Saat Janam: the top of the ladder (only the fields the sheet reads differ). */
const SAAT_JANAM: Rishta = {
  ...START,
  level: LEVELS.length,
  name: top?.name ?? '',
  line: top?.line ?? '',
  next: null,
  toNext: null,
  progress: 1,
}
const DATING: Rishta = { ...START, level: 3 }

beforeEach(() => {
  opened.length = 0
  failImport = null
  gone.mockClear()
})

function sheet(r: Rishta, since: number | null, toast = vi.fn()) {
  return render(
    <ToastContext value={toast}>
      <RishtaSheet open rishta={r} badges={[]} since={since} onClose={vi.fn()} onReplay={vi.fn()} />
    </ToastContext>,
  )
}

const shaadiButton = () => screen.queryByRole('button', { name: 'Shaadi card banao' })

async function tap() {
  await act(async () => {
    fireEvent.click(shaadiButton() as HTMLElement)
    await vi.dynamicImportSettled()
  })
}

describe('the Rishta sheet’s shaadi card', () => {
  test('is offered at Saat Janam and from the first date’s anniversary, and not before', () => {
    // Below Saat Janam, a first date 364 days ago: no card yet.
    const a = sheet(DATING, Date.now() - 364 * DAY)
    expect(shaadiButton()).toBeNull()
    a.unmount()
    // No first date at all: nothing to celebrate.
    const b = sheet(DATING, null)
    expect(shaadiButton()).toBeNull()
    b.unmount()
    // A year and more since the first date, at any level.
    const c = sheet(DATING, Date.now() - 400 * DAY)
    expect(shaadiButton()).toBeTruthy()
    c.unmount()
    // Saat Janam, whenever the first date was.
    sheet(SAAT_JANAM, Date.now() - 30 * DAY)
    expect(shaadiButton()).toBeTruthy()
  })

  test('on the anniversary it opens the ceremony’s card sheet, loaded on tap, and closes back to the sheet', async () => {
    sheet(DATING, Date.now() - 400 * DAY)
    // Lazy: nothing of the card sheet is rendered until the tap.
    expect(opened).toHaveLength(0)
    await tap()
    expect(opened.at(-1)).toMatchObject({ rishta: DATING, level: 3, opensOn: 'shaadi' })
    expect(screen.getByRole('dialog', { name: 'Card sheet' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close card' }))
    expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
    // The hisaab sheet is still there.
    expect(screen.getByRole('dialog', { name: 'Rishta ka hisaab' })).toBeTruthy()
  })

  test('a card chunk that cannot load says so in a toast', async () => {
    failImport = STALE
    const toast = vi.fn()
    sheet(SAAT_JANAM, Date.now() - 30 * DAY, toast)
    await tap()
    // The words come from the shared stale-chunk rules (src/app/staleCard.test.tsx).
    expect(toast).toHaveBeenCalledWith('gone: Shaadi card', 'plain')
    expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
  })
})

test('a genuine error in the card’s code is said kindly, with no stale-chunk reload (pass 86)', async () => {
  failImport = new TypeError("Cannot read properties of undefined (reading 'level')")
  const toast = vi.fn()
  sheet(SAAT_JANAM, Date.now() - 30 * DAY, toast)
  await tap()
  expect(toast).toHaveBeenCalledWith(
    "Shaadi card nahi khula (Cannot read properties of undefined (reading 'level')). Dobara try karo.",
    'plain',
  )
  expect(gone).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog', { name: 'Card sheet' })).toBeNull()
})

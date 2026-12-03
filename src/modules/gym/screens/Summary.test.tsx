import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { COPY } from '../../../core/data/copy.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

const BENCH = 'barbell-bench-press'
const PUSH_UP = 'push-up'

let vibrate: ReturnType<typeof vi.fn>

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
  vibrate = vi.fn(() => true)
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  delete document.documentElement.dataset.motion
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'vibrate')
})

type Set = [exerciseId: string, kg: number | null, reps: number]

/** Finished sessions, two days apart; returns their ids. */
async function seed(sessions: Set[][], motion: 'system' | 'reduced' = 'system') {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await db.settings.update('me', { motion })
  const ids: string[] = []
  let at = Date.UTC(2026, 9, 1, 12)
  for (const sets of sessions) {
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      sets.map(([exerciseId, kg, reps], order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId,
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg,
        reps,
        sec: null,
        rir: null,
        doneAt: at + 60_000 * (order + 1),
      })),
    )
    await finishSession(s.id, db, at + 50 * 60_000)
    ids.push(s.id)
    at += 2 * 86_400_000
  }
  return ids
}

async function open(hash: string) {
  window.location.hash = hash
  render(<App />)
  await screen.findByRole('main', { name: 'Workout summary' }, { timeout: 20_000 })
  return document.querySelector<HTMLElement>('[data-reveal]')
}

/** A tap anywhere skips the reveal. Retried: the screen's listeners attach just after it paints. */
async function tapToSkip(root: HTMLElement | null) {
  await waitFor(() => {
    fireEvent.pointerDown(document.body)
    expect(root?.dataset.reveal).toBe('done')
  })
}

/** The value shown under a stat's label (matched on the label's whole text, unit included). */
const statValue = (label: string) => {
  const dt = [...document.querySelectorAll('dt')].find((d) => d.textContent === label)
  if (!dt) throw new Error(`no stat labelled ${label}`)
  return dt.parentElement?.querySelector('dd') ?? null
}

describe('the end credits (fresh summary)', () => {
  test(
    'everything is in the page from the first frame; a tap skips to the end and lands the records',
    { timeout: 30_000 },
    async () => {
      const [, second] = await seed([
        [[BENCH, 60, 8]],
        [
          [BENCH, 62.5, 8],
          [BENCH, 62.5, 7],
        ],
      ])
      const root = await open(`#/summary/${second ?? ''}`)
      expect(root?.dataset.reveal).toBe('playing')
      // Final values are there for assistive tech while the visible copy counts up on top.
      const sets = statValue('Sets')
      expect(sets?.querySelector('[aria-hidden="true"]')).not.toBeNull()
      expect(sets?.firstElementChild?.textContent).toBe('2')
      expect(screen.getByText('Date poori hui')).toBeTruthy()
      expect(screen.getByText('Naye records')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Story share karo' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Shukriya. Ghar chalo.' })).toBeTruthy()
      expect(vibrate).not.toHaveBeenCalled()

      await tapToSkip(root)
      expect(sets?.textContent).toBe('2')
      expect(vibrate).toHaveBeenCalledWith([24, 90, 40])
      // The record, what it was before, and a stamp that is decoration only.
      const card = screen.getByText('Naye records').parentElement as HTMLElement
      expect(within(card).getByText('Barbell Bench Press')).toBeTruthy()
      expect(within(card).getByText(/62\.5 kg/)).toBeTruthy()
      expect(within(card).getByText(/pehle 60 kg/)).toBeTruthy()
      expect(within(card).getByText('Naya record').getAttribute('aria-hidden')).toBe('true')
      // The fun line, marked approx: 62.5 × 15 = 937.5 kg.
      expect(screen.getByText(/^Aaj tumne .+ utha li(ye)?$/)).toBeTruthy()
      expect(screen.getByText(/^approx · 1 /)).toBeTruthy()
    },
  )

  test(
    'plays to the end on its own in about 3–4 s, buzzing once for the records',
    { timeout: 30_000 },
    async () => {
      const [, second] = await seed([[[BENCH, 60, 8]], [[BENCH, 65, 8]]])
      const root = await open(`#/summary/${second ?? ''}`)
      expect(root?.dataset.reveal).toBe('playing')
      await waitFor(
        () => {
          expect(root?.dataset.reveal).toBe('done')
        },
        { timeout: 6000 },
      )
      expect(vibrate).toHaveBeenCalledTimes(1)
      expect(vibrate).toHaveBeenCalledWith([24, 90, 40])
    },
  )

  test(
    'no records: no buzz, even when skipped; a key press skips too',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([[[BENCH, 60, 8]]])
      const root = await open(`#/summary/${only ?? ''}`)
      expect(screen.queryByText('Naye records')).toBeNull()
      await waitFor(() => {
        fireEvent.keyDown(window, { key: 'ArrowDown' })
        expect(root?.dataset.reveal).toBe('done')
      })
      expect(vibrate).not.toHaveBeenCalled()
    },
  )

  test(
    'focus arriving on the heading does not skip; a keyboard reaching a button does',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([[[BENCH, 60, 8]]])
      const root = await open(`#/summary/${only ?? ''}`)
      // Let the reveal's listeners attach (an effect after paint), so this check isn't vacuous.
      await new Promise((r) => setTimeout(r, 300))
      const h1 = screen.getByRole('heading', { level: 1 })
      h1.tabIndex = -1
      // The app may have focused it already: leave and come back, so focus really arrives.
      h1.blur()
      const arrived = vi.fn()
      h1.addEventListener('focusin', arrived)
      h1.focus()
      expect(arrived).toHaveBeenCalled()
      await new Promise((r) => setTimeout(r, 50))
      expect(root?.dataset.reveal).toBe('playing')
      await waitFor(() => {
        screen.getByRole('button', { name: 'Story share karo' }).focus()
        expect(root?.dataset.reveal).toBe('done')
      })
    },
  )

  test(
    'the map lights region by region, in the order the work was done',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([
        [
          [BENCH, 60, 8],
          ['barbell-back-squat', 80, 5],
        ],
      ])
      await open(`#/summary/${only ?? ''}`)
      const delay = (id: string) =>
        document.querySelector<SVGPathElement>(`path[data-region="${id}"]`)?.style.animationDelay ??
        ''
      const chest = Number.parseInt(delay('chest_mid'), 10)
      const quads = Number.parseInt(delay('quads'), 10)
      // Bench first, so the chest lights before the squat's quads; untrained calves never do.
      expect(chest).toBeGreaterThan(0)
      expect(quads).toBeGreaterThan(chest)
      expect(delay('calves')).toBe('')
      expect(document.querySelector('[data-glow]')).not.toBeNull()
    },
  )

  test(
    'bodyweight only: reps instead of an empty volume, and a cricket line',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([
        [
          [PUSH_UP, null, 20],
          [PUSH_UP, null, 18],
        ],
      ])
      await tapToSkip(await open(`#/summary/${only ?? ''}`))
      expect(screen.queryByText(/^Volume/, { selector: 'dt' })).toBeNull()
      await waitFor(() => {
        expect(statValue('Reps')?.textContent).toBe('38')
      })
      expect(screen.getByText('Aaj tumne 6.3 over ka spell daala')).toBeTruthy()
      expect(screen.getByText('har rep ek gend · 1 over = 6 gendein')).toBeTruthy()
      // Its picture is a code-drawn bat, not an emoji (the same on every phone).
      const line = screen.getByText('Aaj tumne 6.3 over ka spell daala').closest('div')
      const icon = line?.querySelector('svg[data-icon="bat"]')
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
      expect(/\p{Extended_Pictographic}/u.test(line?.textContent ?? '')).toBe(false)
    },
  )

  test(
    'the first workout ever gets its own line; the next one does not',
    { timeout: 30_000 },
    async () => {
      const firstLines = COPY.filter((l) => l.m === 'first_date').map((l) =>
        l.t.replace('{name}', 'Rutu'),
      )
      expect(firstLines).toContain('Pehli date. Yaad rahegi.')
      const [first, second] = await seed([[[BENCH, 60, 8]], [[BENCH, 60, 8]]])
      const root = await open(`#/summary/${first ?? ''}`)
      await tapToSkip(root)
      const love = () =>
        waitFor<string>(() => {
          const text = document.querySelector('p[data-roll] > span:last-child')?.textContent ?? ''
          expect(text).not.toBe('')
          return text
        })
      expect(firstLines).toContain(await love())
      cleanup()
      const again = await open(`#/summary/${second ?? ''}`)
      await tapToSkip(again)
      expect(firstLines).not.toContain(await love())
    },
  )

  test('a weighted session labels the volume with its unit', { timeout: 30_000 }, async () => {
    const [only] = await seed([[[BENCH, 60, 8]]])
    await tapToSkip(await open(`#/summary/${only ?? ''}`))
    expect(statValue('Volume · kg')?.textContent).toBe('480')
  })

  test(
    'a session with no working sets: an honest dash, no fun line, and the credits still end',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([[]])
      const root = await open(`#/summary/${only ?? ''}`)
      expect(statValue('Sets')?.firstElementChild?.textContent).toBe('0')
      expect(statValue('Volume')?.firstElementChild?.textContent).toBe('—')
      expect(screen.queryByText(/^Aaj tumne/)).toBeNull()
      await waitFor(
        () => {
          expect(root?.dataset.reveal).toBe('done')
        },
        { timeout: 6000 },
      )
      expect(screen.getByRole('button', { name: 'Shukriya. Ghar chalo.' })).toBeTruthy()
    },
  )

  test(
    'moving to another session’s summary starts its own credits, with its own numbers',
    { timeout: 30_000 },
    async () => {
      const [first, second] = await seed([
        [[BENCH, 60, 8]],
        [
          [BENCH, 50, 10],
          [BENCH, 50, 10],
          [BENCH, 50, 10],
        ],
      ])
      const root = await open(`#/summary/${first ?? ''}`)
      await tapToSkip(root)
      expect(statValue('Sets')?.textContent).toBe('1')
      window.location.hash = `#/summary/${second ?? ''}`
      // The same Summary is reused for the new route: the credits restart for the new session,
      // never showing the old one's numbers in between.
      await waitFor(() => {
        expect(document.querySelector('[data-reveal]')?.getAttribute('data-reveal')).toBe('playing')
      })
      expect(statValue('Sets')?.firstElementChild?.textContent).toBe('3')
    },
  )
})

describe('reduced motion and history', () => {
  test(
    'reduced motion shows the final state at once: no counting, no staged map, one buzz',
    { timeout: 30_000 },
    async () => {
      const [, second] = await seed([[[BENCH, 60, 8]], [[BENCH, 65, 8]]], 'reduced')
      const root = await open(`#/summary/${second ?? ''}`)
      await waitFor(() => {
        expect(root?.dataset.reveal).toBe('done')
      })
      expect(statValue('Sets')?.querySelector('[aria-hidden="true"]')).toBeNull()
      expect(document.querySelector('[data-flash]')).toBeNull()
      // Reduced motion keeps haptics: the records buzz once, on arrival.
      expect(vibrate).toHaveBeenCalledTimes(1)
      expect(vibrate).toHaveBeenCalledWith([24, 90, 40])
    },
  )

  test(
    'a past workout from history is calm: no reveal, no going home, but it can be shared',
    { timeout: 30_000 },
    async () => {
      const [only] = await seed([[[BENCH, 60, 8]]])
      const root = await open(`#/progress/session/${only ?? ''}`)
      expect(root?.dataset.reveal).toBe('done')
      expect(screen.queryByText('Date poori hui')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Shukriya. Ghar chalo.' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Story share karo' })).toBeTruthy()
    },
  )
})

describe('Story share karo', () => {
  test('loads the card on tap and opens its preview sheet', { timeout: 30_000 }, async () => {
    // jsdom has no 2D canvas: the sheet must say so rather than show a blank card.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const [only] = await seed([[[BENCH, 60, 8]]])
    const root = await open(`#/summary/${only ?? ''}`)
    await tapToSkip(root)
    expect(screen.queryByRole('heading', { name: 'Story card' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Story share karo' }))
    expect(
      await screen.findByRole('heading', { name: 'Story card' }, { timeout: 10_000 }),
    ).toBeTruthy()
    expect(screen.getByRole('img', { name: /^Story card: Full body A, / })).toBeTruthy()
    await screen.findByText(/^Card nahi ban paaya \(Canvas 2D is not available\)/)
  })
})

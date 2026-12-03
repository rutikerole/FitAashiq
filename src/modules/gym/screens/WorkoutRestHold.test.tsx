// The dock never changes shape by itself under a thumb that is using it (ADR-028 §7, device pass
// 83). A person mashing −15 every ~half second across the last 10 s used to find the logger open
// under their thumb: the next taps landed on "Decrease Reps" (6 → 1 reps, silently), +15 opened the
// reps keypad, and a tap on the row logged a set. Through the real app and a real (fake-indexeddb)
// database. The taps land where the thumb is: on the calm layout's −15 / +15 / row, or, once the
// logger has opened, on what the open logger puts in those places at 360 × 740 (measured on device:
// −15 → "Decrease Reps", +15 → the reps value, the row → "Set done").
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  logSet,
  saveProfileAndPlan,
  setRest,
  startSession,
} from '../../../db/repo.ts'
import { AUTO_SHIFT_MS, DOUBLE_TAP_MS, REST_HOLD_MS } from './Workout.tsx'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** The calm layout, once its own fold (which arms the double-tap guard) has passed. */
async function findRow() {
  const row = await screen.findByRole('button', { name: /Agla:/ }, { timeout: 5000 })
  await waitFor(() => {
    expect(row.getAttribute('aria-disabled')).not.toBe('true')
  })
  return row
}
const isFolded = () => screen.queryByRole('button', { name: /Agla:/ }) !== null
const timer = () => screen.getByRole('timer')
const restEndsAt = async () => (await db.sessions.toArray())[0]?.restEndsAt ?? null
const reps = () => screen.getByRole('button', { name: /^Reps: / }).getAttribute('aria-label')

/** A workout already running: one set logged 30 s ago, and a rest that ends in `left` ms. */
async function resting(left: number) {
  const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
  const plan = await saveProfileAndPlan(profile)
  const s = await startSession({ plan, profile, units: 'metric' }, db, Date.now() - 60_000)
  const item = s.items[0]
  if (!item) throw new Error('empty day')
  await logSet(s, item, { kg: 20, reps: 8, sec: null, rir: null }, 'work', db, Date.now() - 30_000)
  await setRest(s.id, Date.now() + left)
  window.location.hash = '#/workout'
}

/** A finger on the screen: pointer down, then the click (what a touch sends). */
function touch(el: HTMLElement) {
  fireEvent.pointerDown(el)
  fireEvent.click(el)
}

/** Where the thumb is, in the calm layout, and what the open logger puts there instead. */
const SPOT = {
  m15: { calm: /^−15/, open: 'Decrease Reps' },
  p15: { calm: /^\+15/, open: /^Reps: / },
  row: { calm: /Agla:/, open: /Set done/ },
} as const
function tapSpot(spot: keyof typeof SPOT) {
  const { calm, open } = SPOT[spot]
  touch(screen.getByRole('button', { name: isFolded() ? calm : open }))
}

test(
  'mashing −15 every ~500 ms across 10 s left and across zero: the dock holds still, nothing is changed or logged',
  { timeout: 30_000 },
  async () => {
    await resting(24_500)
    render(<App />)
    await findRow()
    const ends0 = await restEndsAt()
    // 24.5 s → 9.5 s (crosses 10 s), → 0 (the −15 ends the rest), then −15 at zero changes nothing.
    for (let i = 0; i < 6; i++) {
      tapSpot('m15')
      await wait(500)
      // The thumb is still on the rest: the logger has not opened under it.
      expect(isFolded()).toBe(true)
      expect(screen.queryByRole('button', { name: /Set done/ })).toBeNull()
      expect(screen.queryByRole('dialog')).toBeNull()
    }
    // The −15s all worked (the rest ran out), and the words still changed: only the layout waited.
    const ends = await restEndsAt()
    expect(ends).not.toBeNull()
    expect(ends ?? 0).toBeLessThan((ends0 ?? 0) - 20_000)
    expect(timer().textContent).toContain('Chalo!')
    expect(await db.sets.count()).toBe(1)

    // Left alone, the logger opens by itself, REST_HOLD_MS after the last touch, and that moment
    // arms the double-tap guard as before.
    const done = await screen.findByRole(
      'button',
      { name: /Set done/ },
      { timeout: REST_HOLD_MS + 1500 },
    )
    expect(done.getAttribute('aria-disabled')).toBe('true')
    // Nothing was changed while the thumb was busy: the reps are last set's 8.
    expect(reps()).toMatch(/^Reps: 8 reps/)
    expect(await db.sets.count()).toBe(1)
  },
)

test(
  'mashing +15 or the row across 10 s left never opens the reps keypad or logs a set',
  { timeout: 30_000 },
  async () => {
    await resting(20_000)
    render(<App />)
    await findRow()
    // −15 takes it across 10 s left, +15 back above, again and again, every ~500 ms.
    for (let i = 0; i < 2; i++) {
      tapSpot('m15')
      await wait(500)
      tapSpot('p15')
      await wait(500)
      expect(isFolded()).toBe(true)
      expect(screen.queryByRole('dialog')).toBeNull()
    }
    tapSpot('m15')
    await wait(500)
    expect(isFolded()).toBe(true)
    // A tap on the row is still the row (the person opens the logger), never "Set done".
    tapSpot('row')
    await screen.findByRole('button', { name: /Set done/ })
    await wait(DOUBLE_TAP_MS + 100)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(reps()).toMatch(/^Reps: 8 reps/)
    expect(await db.sets.count()).toBe(1)
  },
)

test(
  'with nothing touched, the logger still opens by itself at 10 s left ("Taiyaar?")',
  { timeout: 30_000 },
  async () => {
    await resting(12_000)
    render(<App />)
    await findRow()
    expect(timer().textContent).toContain('Saans lo')
    // Opens within a tick or two of 10 s left (the clock ticks every 250 ms), not REST_HOLD_MS later.
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 2000 + 900 })
    expect(timer().textContent).toContain('Taiyaar?')
    const left = (await restEndsAt()) ?? 0
    expect(left - Date.now()).toBeGreaterThan(10_000 - 900)
  },
)

test(
  'a −15 that ends the rest does not drop the next tap on the reps stepper or the keypad',
  { timeout: 30_000 },
  async () => {
    // The logger already open for this rest (the person opened it), then −15 ends the rest.
    await resting(12_000)
    render(<App />)
    touch(await findRow())
    await screen.findByRole('button', { name: /Set done/ })
    await wait(DOUBLE_TAP_MS + 50)
    touch(screen.getByRole('button', { name: /^−15/ }))
    await waitFor(() => {
      expect(timer().textContent).toContain('Chalo!')
    })
    // Straight on to the stepper: it counts.
    const before = reps()
    touch(screen.getByRole('button', { name: 'Increase Reps' }))
    expect(reps()).not.toBe(before)
    touch(screen.getByRole('button', { name: /^Reps: / }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Done' }))
    expect(await db.sets.count()).toBe(1)
  },
)

test(
  'from the calm layout, a −15 that ends the rest opens the logger once the thumb rests, and then the stepper and keypad take the next tap',
  { timeout: 30_000 },
  async () => {
    await resting(13_000)
    render(<App />)
    await findRow()
    touch(screen.getByRole('button', { name: /^−15/ })) // 13 s → 0
    await waitFor(() => {
      expect(timer().textContent).toContain('Chalo!')
    })
    expect(isFolded()).toBe(true)
    const done = await screen.findByRole(
      'button',
      { name: /Set done/ },
      { timeout: REST_HOLD_MS + 1500 },
    )
    await waitFor(() => {
      expect(done.getAttribute('aria-disabled')).not.toBe('true')
    })
    const before = reps()
    touch(screen.getByRole('button', { name: 'Increase Reps' }))
    expect(reps()).not.toBe(before)
    touch(screen.getByRole('button', { name: /^Reps: / }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
  },
)

test(
  'what the person does still changes the dock at once: a tap on the row opens it',
  { timeout: 30_000 },
  async () => {
    await resting(60_000)
    render(<App />)
    await findRow()
    // A −15 a moment ago, then the row: no waiting for the hold.
    touch(screen.getByRole('button', { name: /^−15/ }))
    await wait(DOUBLE_TAP_MS + 50)
    touch(screen.getByRole('button', { name: /Agla:/ }))
    const done = await screen.findByRole('button', { name: /Set done/ }, { timeout: 300 })
    // Opening armed the double-tap guard.
    expect(done.getAttribute('aria-disabled')).toBe('true')
  },
)

test('Skip right after a −15 ends the rest at once', { timeout: 30_000 }, async () => {
  await resting(60_000)
  render(<App />)
  await findRow()
  touch(screen.getByRole('button', { name: /^−15/ }))
  await wait(DOUBLE_TAP_MS + 50)
  touch(screen.getByRole('button', { name: 'Skip: end rest now' }))
  // The logger opens at once (Skip is the person's own change); the rest ends with the write.
  expect(screen.getByRole('button', { name: /Set done/ })).toBeTruthy()
  await waitFor(
    () => {
      expect(screen.queryByRole('timer')).toBeNull()
    },
    { timeout: 500 },
  )
})

test(
  'an idle person’s tap just after the logger opens by itself at 10 s changes nothing (the longer guard)',
  { timeout: 30_000 },
  async () => {
    // Untouched until the automatic open; then a single tap where −15, +15 or the row was.
    for (const spot of ['m15', 'p15', 'row'] as const) {
      await deleteAllData(db)
      await resting(12_500)
      const view = render(<App />)
      await findRow()
      await waitFor(
        () => {
          expect(isFolded()).toBe(false)
        },
        { timeout: 6000 },
      )
      const before = reps()
      const sets = await db.sets.count()
      await wait(450) // the thumb arrives after the double-tap window (350 ms) has passed
      tapSpot(spot)
      await wait(200)
      expect(reps()).toBe(before)
      expect(screen.queryByRole('dialog')).toBeNull() // no keypad
      expect(await db.sets.count()).toBe(sets) // nothing logged
      view.unmount()
    }
  },
)

// Review pass 86: a dock change is the person's or automatic by what triggered it, never by how
// close a touch was. A touch near an automatic open made it "theirs" (the short guard, so a set got
// logged unseen); a slow press or a pick outside the dock made the person's own open "automatic"
// (the long guard, so their next step was dropped without a cue).

test(
  'a press on the row that spans the automatic open at 10 s logs no set',
  { timeout: 60_000 },
  async () => {
    for (let attempt = 0; ; attempt++) {
      if (attempt === 5) throw new Error('could not catch the 10 s mark between two ticks')
      await deleteAllData(db)
      await resting(13_000)
      const view = render(<App />)
      await findRow()
      const ends = (await restEndsAt()) ?? 0
      // Just past 10 s left, before the next 250 ms tick would open the logger by itself.
      while (ends - Date.now() > 10_000) await wait(3)
      if (!isFolded()) {
        view.unmount()
        continue // the tick beat us: try again
      }
      // The thumb goes down on the row now. Its click (the touch ending) arrives 400 ms after the
      // logger opens, if it opens (or 1 s after the press), on whatever is there then.
      fireEvent.pointerDown(screen.getByRole('button', { name: /Agla:/ }))
      const down = Date.now()
      while (isFolded() && Date.now() - down < 600) await wait(5)
      await wait(400)
      fireEvent.click(screen.getByRole('button', { name: isFolded() ? /Agla:/ : /Set done/ }))
      await wait(400)
      expect(await db.sets.count()).toBe(1)
      view.unmount()
      return
    }
  },
)

/** Opens the logger as `open` does, then a step 450 ms later: past 350 ms, inside 900 ms. */
async function stepAfterOpen(open: () => Promise<void>) {
  await open()
  const done = await screen.findByRole('button', { name: /Set done/ })
  // The person opened it: the short guard, and the steps never look or act dead past it.
  expect(done.getAttribute('aria-disabled')).toBe('true')
  await wait(450)
  expect(screen.getByRole('button', { name: 'Increase Reps' }).getAttribute('aria-disabled')).toBe(
    null,
  )
  const before = reps()
  touch(screen.getByRole('button', { name: 'Increase Reps' }))
  expect(reps()).not.toBe(before)
}

test(
  'a slow press on the row opens it as the person’s own change: the next step counts',
  {
    timeout: 30_000,
  },
  async () => {
    await resting(60_000)
    render(<App />)
    await stepAfterOpen(async () => {
      const row = await findRow()
      fireEvent.pointerDown(row)
      await wait(330)
      fireEvent.click(row)
    })
  },
)

test(
  'a set picked in the list mid-rest opens the logger as the person’s own change: the next step counts',
  {
    timeout: 30_000,
  },
  async () => {
    await resting(60_000)
    render(<App />)
    await stepAfterOpen(async () => {
      await findRow()
      const pick = screen.getAllByRole('button', { name: /: set 2$/ })[0]
      if (!pick) throw new Error('no set 2 in the list')
      touch(pick)
    })
  },
)

test(
  'Skip from the calm layout, even a slow press, then a quick "Set done": it logs',
  {
    timeout: 30_000,
  },
  async () => {
    await resting(60_000)
    render(<App />)
    await findRow()
    const skip = screen.getByRole('button', { name: 'Skip: end rest now' })
    fireEvent.pointerDown(skip)
    await wait(330)
    fireEvent.click(skip)
    await waitFor(() => {
      expect(screen.queryByRole('timer')).toBeNull()
    })
    await wait(DOUBLE_TAP_MS + 100)
    fireEvent.click(screen.getByRole('button', { name: /Set done/ }))
    await waitFor(async () => {
      expect(await db.sets.count()).toBe(2)
    })
  },
)

test(
  'an automatic open says its steps are waiting (aria-disabled), then lets them through',
  {
    timeout: 30_000,
  },
  async () => {
    await resting(12_000)
    render(<App />)
    await findRow()
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 2900 })
    const inc = screen.getByRole('button', { name: 'Increase Reps' })
    expect(inc.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('button', { name: /^Reps: / }).getAttribute('aria-disabled')).toBe(
      'true',
    )
    await waitFor(
      () => {
        expect(inc.getAttribute('aria-disabled')).toBe(null)
      },
      { timeout: AUTO_SHIFT_MS + 500 },
    )
    const before = reps()
    touch(inc)
    expect(reps()).not.toBe(before)
  },
)

// The calm rest (ADR-028, P2 polish): while resting, the logger folds into one "Agla" row and the
// breathing ring has the screen. Through the real app and a real (fake-indexeddb) database.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  logSet,
  saveProfileAndPlan,
  setRest,
  startSession,
} from '../../../db/repo.ts'
import layout from '../../../ui/components/Layout.module.css'
import { REST_SETTLE_MS } from './Workout.tsx'
import styles from './Workout.module.css'

const DAY = 86_400_000

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

const setDone = () => screen.getByRole('button', { name: /Set done/ })
const row = () => screen.getByRole('button', { name: /Agla:/ })
const findRow = () => screen.findByRole('button', { name: /Agla:/ }, { timeout: 5000 })
const timer = () => screen.getByRole('timer')
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Taps like a person: waits until the button accepts taps again (double-tap guard). */
async function tapWhenReady(button: () => HTMLElement) {
  await waitFor(
    () => {
      expect(button().getAttribute('aria-disabled')).not.toBe('true')
    },
    { timeout: 3000 },
  )
  fireEvent.click(button())
}

/** Serif love lines on screen: the rest line, the finish line and the list's opening line. */
const loveLines = () =>
  document.querySelectorAll(`.${styles.restLine}, .${styles.finishText}, .${layout.love}`).length

/** A workout already running: one set logged `ago` ms ago, and a rest that ends in `left` ms. */
async function resting(left: number, ago = 30_000) {
  const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
  const plan = await saveProfileAndPlan(profile)
  const s = await startSession({ plan, profile, units: 'metric' }, db, Date.now() - 60_000)
  const item = s.items[0]
  if (!item) throw new Error('empty day')
  await logSet(s, item, { kg: 20, reps: 8, sec: null, rir: null }, 'work', db, Date.now() - ago)
  await setRest(s.id, Date.now() + left)
  window.location.hash = '#/workout' // the app reopens on the running workout
  return exercise(item.exerciseId).name
}

test(
  'after a set the logger stays open a moment, then folds into one "Agla" row; a tap opens it',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    // The set's moment (hearts, the row's stamp) plays in the open logger.
    expect(screen.queryByRole('button', { name: /Set done/ })).not.toBeNull()
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()

    // Then the rest takes the screen: one row with the next set, the ring, the rest controls.
    const folded = await findRow()
    expect(folded.textContent).toMatch(/Agla: .+ · Set 2\/\d+/)
    expect(folded.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: /Set done/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Increase Reps' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Skip: end rest now' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^\+15/ })).toBeTruthy()
    expect(timer().textContent).toContain('Saans lo')
    // The rest line is scoped to the set it follows.
    expect(await screen.findByText(/^Set 1 ho gaya · /, {}, { timeout: 3000 })).toBeTruthy()

    // A tap on the row opens the logger, and the second touch of a double tap (landing where the
    // row was, now "Set done") logs nothing: opening armed the double-tap guard.
    await tapWhenReady(row)
    expect(setDone().getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(setDone())
    await wait(300)
    expect(await db.sets.count()).toBe(1)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Increase Reps' })).toBeTruthy()
    // Opened for this rest, it stays open: it never folds away under someone using it.
    await wait(REST_SETTLE_MS / 2)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    // Logging works from the opened logger, mid-rest.
    await tapWhenReady(setDone)
    await waitFor(async () => {
      expect(await db.sets.count()).toBe(2)
    })
  },
)

test(
  'a step or the keypad during the first moments keeps the logger open for that rest',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Increase Reps' }))
    await wait(REST_SETTLE_MS + 600)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Set done/ })).toBeTruthy()
  },
)

test(
  '±15 during the first moments keeps the logger open for that rest, like a step',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    await tapWhenReady(() => screen.getByRole('button', { name: /^\+15/ }))
    await wait(REST_SETTLE_MS + 600)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Set done/ })).toBeTruthy()
  },
)

test(
  'the logger opens by itself at 10 s left ("Taiyaar?"); that moment ignores taps and steps; +15 keeps it open',
  { timeout: 30_000 },
  async () => {
    await resting(11_300)
    render(<App />)
    // A rest already under way (the app reopened mid-rest) is calm at once.
    await findRow()
    expect(timer().textContent).toContain('Saans lo')
    expect(loveLines()).toBeLessThanOrEqual(1)

    const done = await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect(timer().textContent).toContain('Taiyaar?')
    // The dock just changed shape under the thumb: "Set done" and ± steps ignore that moment.
    expect(done.getAttribute('aria-disabled')).toBe('true')
    const reps = () => screen.getByRole('button', { name: /^Reps: / }).getAttribute('aria-label')
    const before = reps()
    fireEvent.click(screen.getByRole('button', { name: 'Increase Reps' }))
    expect(reps()).toBe(before)
    await waitFor(() => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Increase Reps' }))
    expect(reps()).not.toBe(before)

    // +15 takes the rest back above 10 s, but the logger was opened for this rest: it stays.
    await tapWhenReady(() => screen.getByRole('button', { name: /^\+15/ }))
    await waitFor(() => {
      expect(timer().textContent).toContain('Saans lo')
    })
    await wait(600)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
  },
)

test('a rest that has run out says "Chalo!" with the logger open', async () => {
  await resting(-1500)
  render(<App />)
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  expect(timer().textContent).toMatch(/\+0:0\dChalo!$/)
  expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
})

test('skipping a calm rest opens the logger', { timeout: 30_000 }, async () => {
  await resting(90_000)
  render(<App />)
  await findRow()
  await tapWhenReady(() => screen.getByRole('button', { name: 'Skip: end rest now' }))
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
  // The logger opens with the tap; the rest ends when its write lands.
  await waitFor(() => {
    expect(screen.queryByRole('timer')).toBeNull()
  })
})

test(
  'keyboard: focus follows the fold to the row, and Enter on the row lands in the logger',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await waitFor(() => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    })
    setDone().focus()
    fireEvent.click(setDone()) // Enter on the focused button
    // "Set done" folds away: focus never falls to the page, it moves to the row.
    const folded = await findRow()
    await waitFor(() => {
      expect(document.activeElement).toBe(folded)
    })
    await waitFor(() => {
      expect(folded.getAttribute('aria-disabled')).not.toBe('true')
    })
    fireEvent.click(folded)
    const logger = await screen.findByRole('group', { name: /: set 2 of \d+$/ })
    expect(document.activeElement).toBe(logger)
    // From there, Tab order reaches the steppers and "Set done" as before.
    expect(within(logger).getByRole('button', { name: /Set done/ })).toBeTruthy()
  },
)

test(
  'one serif love line at a time: the opening line goes after the first set; the rest line shows only while the rest has the screen',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // Before any set: the header quote (the list's opening line) is the one love line.
    await waitFor(() => {
      expect(document.querySelectorAll(`.${layout.love}`)).toHaveLength(1)
    })
    expect(loveLines()).toBe(1)
    await tapWhenReady(setDone)
    // Once a set is logged the header quote is gone, for good.
    await waitFor(() => {
      expect(document.querySelectorAll(`.${layout.love}`)).toHaveLength(0)
    })
    expect(loveLines()).toBeLessThanOrEqual(1)
    // The calm rest: its line is the only one.
    await findRow()
    await waitFor(() => {
      expect(document.querySelectorAll(`.${styles.restLine}`)).toHaveLength(1)
    })
    expect(loveLines()).toBe(1)
    // The logger opened mid-rest: no serif line beside it (the set hint is plain text).
    await tapWhenReady(row)
    await screen.findByRole('button', { name: /Set done/ })
    expect(loveLines()).toBe(0)
  },
)

test('the header shows session progress, with the same in words for screen readers', async () => {
  await resting(90_000)
  render(<App />)
  const bar = await screen.findByRole('progressbar', { name: 'Aaj ka workout' }, { timeout: 5000 })
  await waitFor(() => {
    expect(bar.getAttribute('aria-valuenow')).toBe('1')
  })
  const total = Number(bar.getAttribute('aria-valuemax'))
  expect(total).toBeGreaterThan(1)
  expect(bar.getAttribute('aria-valuetext')).toMatch(
    new RegExp(`^1 of ${String(total)} sets done, 0 of \\d+ exercises$`),
  )
  // The muscle maps it replaced are gone from the header.
  expect(screen.queryByRole('img', { name: /Muscles trained/ })).toBeNull()
})

test(
  'the race is scoped: the logger names the set it targets, the rest line names the set it follows',
  { timeout: 30_000 },
  async () => {
    // Last time: 40 × 8, twice.
    const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 1 })
    const plan = await saveProfileAndPlan(profile)
    const at = Date.now() - 3 * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    const item = s.items[0]
    if (!item) throw new Error('empty day')
    if (exercise(item.exerciseId).load !== 'weight') throw new Error('fixture changed')
    for (const i of [0, 1])
      await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', db, at + i * 60_000)
    await finishSession(s.id, db, at + 3_600_000)

    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    const panel = () => document.getElementById('set-panel') as HTMLElement
    await within(panel()).findByText('Purana tu', {}, { timeout: 5000 })
    await setValue('Weight', 40)
    await setValue('Reps', 8)
    // A tie would need one more rep: the target belongs to the set about to be lifted.
    expect(within(panel()).getByText('Set 1 ka target')).toBeTruthy()
    expect(within(panel()).getByText('1 rep aur')).toBeTruthy()
    await setValue('Reps', 9)
    expect(within(panel()).getByText('Set 1 vs purana tu')).toBeTruthy()
    await tapWhenReady(setDone)
    // The rest's race line carries its set: "Set 1 · 9 vs 8 reps".
    expect(await screen.findByText('Set 1 · 9 vs 8 reps', {}, { timeout: 5000 })).toBeTruthy()
  },
)

/** Types a number on the in-app keypad behind one of the steppers. */
async function setValue(which: 'Weight' | 'Reps', value: number) {
  await waitFor(
    () => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    },
    { timeout: 3000 },
  )
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${which}: `) }))
  const pad = await screen.findByRole('dialog')
  for (const k of String(value)) fireEvent.click(within(pad).getByRole('button', { name: k }))
  fireEvent.click(within(pad).getByRole('button', { name: 'Done' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull()
  })
}

// Folding or opening the logger must not remake the rest controls: a keyboard user on −15, +15
// or Skip stays there (the review found focus thrown to the logger on every fold and open).
test(
  'keyboard: a focused rest control keeps focus when the logger folds at 2 s',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    // Tabbed to +15 during the settle (focus only: nothing pressed, so the logger still folds).
    const plus = screen.getByRole('button', { name: /^\+15/ })
    plus.focus()
    await findRow()
    await wait(50)
    expect(plus.isConnected).toBe(true)
    expect(document.activeElement).toBe(plus)
  },
)

test(
  'keyboard: −15 pressed again and again keeps focus through the 10 s auto-open',
  { timeout: 30_000 },
  async () => {
    await resting(24_000)
    render(<App />)
    await findRow()
    const minus = screen.getByRole('button', { name: /^−15/ })
    minus.focus()
    const endsAt = async () => (await db.sessions.toArray())[0]?.restEndsAt ?? null
    const first = await endsAt()
    // 24 s → 9 s: the logger opens by itself under the focused −15.
    await tapWhenReady(() => minus)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    await wait(50)
    expect(minus.isConnected).toBe(true)
    expect(document.activeElement).toBe(minus)
    // And it still works: the next press (once the shape-change guard passes) takes 15 s more.
    const second = await endsAt()
    expect(second).not.toBeNull()
    expect(second).toBeLessThan(first ?? 0)
    await tapWhenReady(() => minus)
    await waitFor(async () => {
      expect(await endsAt()).toBeLessThan(second ?? 0)
    })
  },
)

test(
  'keyboard: the automatic open at 10 s leaves focus on the rest control it was on',
  { timeout: 30_000 },
  async () => {
    await resting(11_300)
    render(<App />)
    await findRow()
    const skip = screen.getByRole('button', { name: 'Skip: end rest now' })
    skip.focus()
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    await wait(50)
    expect(skip.isConnected).toBe(true)
    expect(document.activeElement).toBe(skip)
  },
)

test(
  'a logger opened for this rest stays open across a reload; the next rest folds as usual',
  { timeout: 30_000 },
  async () => {
    await resting(90_000)
    render(<App />)
    await tapWhenReady(row)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    // The page reloads mid-rest (a new App over the same data and the same device storage).
    cleanup()
    render(<App />)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    await wait(REST_SETTLE_MS / 2)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Set done/ })).toBeTruthy()
    // It was kept for that rest only: the next set's rest folds after its 2 s.
    await tapWhenReady(setDone)
    await findRow()
  },
)

test(
  'the kept-open rest is forgotten when the workout ends (pass 84)',
  { timeout: 30_000 },
  async () => {
    await resting(90_000)
    render(<App />)
    await tapWhenReady(row)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    expect(localStorage.getItem('fa:rest-open')).not.toBeNull()
    await tapWhenReady(() => screen.getByRole('button', { name: 'Finish' }))
    await tapWhenReady(() => screen.getByRole('button', { name: /Haan, finish karo/ }))
    await waitFor(
      () => {
        expect(window.location.hash).toMatch(/^#\/summary\//)
      },
      { timeout: 5000 },
    )
    expect(localStorage.getItem('fa:rest-open')).toBeNull()
  },
)

test(
  'deleting the last set mid-rest keeps the logger the person opened (pass 88)',
  { timeout: 30_000 },
  async () => {
    const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
    const plan = await saveProfileAndPlan(profile)
    const s = await startSession({ plan, profile, units: 'metric' }, db, Date.now() - 120_000)
    const item = s.items[0]
    if (!item) throw new Error('empty day')
    await logSet(
      s,
      item,
      { kg: 20, reps: 8, sec: null, rir: null },
      'work',
      db,
      Date.now() - 60_000,
    )
    await logSet(
      s,
      item,
      { kg: 20, reps: 8, sec: null, rir: null },
      'work',
      db,
      Date.now() - 30_000,
    )
    await setRest(s.id, Date.now() + 60_000)
    window.location.hash = '#/workout'
    render(<App />)
    await tapWhenReady(row)
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 4000 })
    await wait(1000)
    const edit = screen.getAllByRole('button', { name: /set 2 done, tap to edit/ })[0]
    if (!edit) throw new Error('no set 2')
    fireEvent.click(edit)
    fireEvent.click(await screen.findByRole('button', { name: /Delete set/ }, { timeout: 4000 }))
    await waitFor(async () => {
      expect(await db.sets.count()).toBe(1)
    })
    await wait(REST_SETTLE_MS + 500)
    expect(screen.queryByRole('button', { name: /Agla:/ })).toBeNull()
    expect((await db.sessions.toArray())[0]?.restEndsAt).not.toBeNull() // the rest goes on
  },
)

// v2 workout (ADR-028): Purana Tu vs Naya Tu, the Saans countdown, the voice coach and the
// set-done moment, through the real app and a real (fake-indexeddb) database.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { render as renderLine } from '../../../core/copy/pick.ts'
import { COPY } from '../../../core/data/copy.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  getActiveSession,
  logSet,
  saveProfileAndPlan,
  setRest,
  startManualDeload,
  startSession,
  updateSettings,
} from '../../../db/repo.ts'
import { resetSpeechPrime } from '../../../platform/speech.ts'
import { fakeVoice, installSpeech, removeSpeech } from '../../../test/fakeSpeech.ts'

const DAY = 86_400_000
const LUB_DUB = [180, 90, 180] // haptic('timer')

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})
afterEach(() => {
  removeSpeech()
  resetSpeechPrime()
  Reflect.deleteProperty(navigator, 'vibrate')
})

/**
 * A one-day plan (every workout is the same day) and one finished workout before today whose
 * first exercise was lifted as `sets`. Returns that exercise.
 */
async function trainedBefore(sets: readonly { kg: number; reps: number }[]) {
  const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 1 })
  const plan = await saveProfileAndPlan(profile)
  const at = Date.now() - 3 * DAY
  const s = await startSession({ plan, profile, units: 'metric' }, db, at)
  const item = s.items[0]
  if (!item) throw new Error('empty day')
  const e = exercise(item.exerciseId)
  if (e.load !== 'weight') throw new Error(`fixture changed: ${e.name} is not weighted`)
  for (const [i, v] of sets.entries())
    await logSet(s, item, { ...v, sec: null, rir: 2 }, 'work', db, at + i * 60_000)
  await finishSession(s.id, db, at + 3_600_000)
  return { plan, name: e.name }
}

async function startWorkout() {
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  return screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
}

/** Types a number on the in-app keypad behind one of the steppers. */
async function setValue(which: 'Weight' | 'Reps', value: number) {
  // Right after a set or a skip the logger ignores taps for a moment (double-tap guard).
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

async function tapWhenReady(button: () => HTMLElement) {
  await waitFor(
    () => {
      expect(button().getAttribute('aria-disabled')).not.toBe('true')
    },
    { timeout: 3000 },
  )
  fireEvent.click(button())
}
const setDone = () => screen.getByRole('button', { name: /Set done/ })
const panel = () => document.getElementById('set-panel') as HTMLElement
const lines = (moment: string) =>
  COPY.filter((l) => l.m === moment).map((l) =>
    renderLine(l.t, { name: 'Rutu', sex: 'unspecified', savage: false, exercise: '' }),
  )

test(
  'the logger races last time: it shows the ghost and the live gain, celebrates a win and keeps its glow',
  { timeout: 30_000 },
  async () => {
    const { name } = await trainedBefore([
      { kg: 40, reps: 8 },
      { kg: 40, reps: 8 },
      { kg: 40, reps: 8 },
    ])
    const first = render(<App />)
    await startWorkout()
    // Last time's numbers load with the screen.
    expect(await within(panel()).findByText('Purana tu', {}, { timeout: 5000 })).toBeTruthy()
    expect(within(panel()).getByText('40 × 8')).toBeTruthy()
    await setValue('Weight', 40)
    await setValue('Reps', 9)
    expect(within(panel()).getByText('+1 rep')).toBeTruthy()
    expect(within(panel()).getByText('vs last time')).toBeTruthy()

    await tapWhenReady(setDone)
    // Announced with the rest, shown above the panel, and the row says so.
    expect(
      await screen.findByText(/Naya tu jeeta: \+1 rep vs last time\./, {}, { timeout: 5000 }),
    ).toBeTruthy()
    expect(screen.getByText('Naya tu jeeta')).toBeTruthy()
    // Set 2 of the same exercise comes next: the pill pops on the button that logged the win.
    expect(
      screen.getByText('Naya tu jeeta').closest('[data-place]')?.getAttribute('data-place'),
    ).toBe('button')
    const card = screen.getByRole('region', { name })
    expect(
      within(card).getByRole('button', {
        name: /set 1 done, tap to edit\. Naya tu jeeta: last time 40 × 8$/,
      }),
    ).toBeTruthy()
    // The rest speaks to the win, once it has settled and has the screen (REST_SETTLE_MS).
    await waitFor(
      () => {
        expect(lines('ghost_beat').some((l) => document.body.textContent.includes(l))).toBe(true)
      },
      { timeout: 5000 },
    )

    // The glow is worked out from the data: it survives the app being closed.
    first.unmount()
    render(<App />)
    const again = await screen.findByRole('region', { name }, { timeout: 5000 })
    expect(
      await within(again).findByRole('button', { name: /set 1 done, tap to edit\. Naya tu jeeta/ }),
    ).toBeTruthy()
  },
)

test(
  'a tie stays neutral, and a set under last time is never shamed',
  { timeout: 30_000 },
  async () => {
    const { name } = await trainedBefore([
      { kg: 40, reps: 8 },
      { kg: 40, reps: 8 },
    ])
    render(<App />)
    await startWorkout()
    await within(panel()).findByText('Purana tu', {}, { timeout: 5000 })
    await setValue('Weight', 40)
    await setValue('Reps', 8)
    // One more rep would be a record: said once, kindly.
    expect(within(panel()).getByText('1 rep aur')).toBeTruthy()
    expect(within(panel()).getByText('= purane tu se aage')).toBeTruthy()
    await tapWhenReady(setDone)
    await screen.findByText(/Rest \d+ seconds\./, {}, { timeout: 5000 })
    const card = screen.getByRole('region', { name })
    expect(within(card).getByRole('button', { name: /set 1 done, tap to edit$/ })).toBeTruthy()
    expect(screen.queryByText('Naya tu jeeta')).toBeNull()
    expect(lines('ghost_under').some((l) => document.body.textContent.includes(l))).toBe(false)

    await tapWhenReady(() => screen.getByRole('button', { name: 'Skip: end rest now' }))
    await screen.findByText(/^Set 2 of/, {}, { timeout: 5000 })
    await setValue('Reps', 7)
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    // A gentle line from the ghost_under bank once the rest settles, and no celebration.
    await waitFor(
      () => {
        expect(lines('ghost_under').some((l) => document.body.textContent.includes(l))).toBe(true)
      },
      { timeout: 5000 },
    )
    expect(screen.queryByText('Naya tu jeeta')).toBeNull()
    expect(within(card).getByRole('button', { name: /set 2 done, tap to edit$/ })).toBeTruthy()
  },
)

test(
  'the rest’s race line follows the set: edited below last time, the win line goes',
  { timeout: 30_000 },
  async () => {
    const { name } = await trainedBefore([{ kg: 40, reps: 8 }])
    render(<App />)
    await startWorkout()
    await within(panel()).findByText('Purana tu', {}, { timeout: 5000 })
    await setValue('Weight', 40)
    await setValue('Reps', 9)
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    const won = () => lines('ghost_beat').some((l) => document.body.textContent.includes(l))
    await waitFor(
      () => {
        expect(won()).toBe(true)
      },
      { timeout: 5000 },
    )
    // The set is edited down to 40 × 7 (as the edit sheet saves it): it no longer beats 40 × 8.
    const active = await getActiveSession()
    const logged = (await db.sets.toArray()).find(
      (x) => x.kind === 'work' && x.sessionId === active?.id,
    )
    if (!logged) throw new Error('no set')
    await db.sets.update(logged.id, { reps: 7 })
    const card = screen.getByRole('region', { name })
    await within(card).findByRole('button', { name: /set 1 done, tap to edit$/ })
    expect(won()).toBe(false)
    expect(screen.getByRole('timer')).toBeTruthy() // still resting, with the usual line
  },
)

test('a first-ever exercise has no ghost: the calibrate line shows instead', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', daysPerWeek: 1 }))
  render(<App />)
  await startWorkout()
  expect(within(panel()).getByText(/Pehli baar: halka shuru karo/)).toBeTruthy()
  // Give the (empty) history time to load: still no ghost.
  await new Promise((r) => setTimeout(r, 300))
  expect(within(panel()).queryByText('Purana tu')).toBeNull()
  expect(within(panel()).getByText(/Pehli baar: halka shuru karo/)).toBeTruthy()
})

test('a deload week races nobody', { timeout: 30_000 }, async () => {
  const { plan, name } = await trainedBefore([{ kg: 40, reps: 8 }])
  await startManualDeload(plan.id)
  render(<App />)
  await startWorkout()
  expect(
    await within(panel()).findByText(
      /Deload hafta: aaj purane tu se race nahi/,
      {},
      { timeout: 5000 },
    ),
  ).toBeTruthy()
  await setValue('Weight', 40)
  await setValue('Reps', 12) // more than last time: still no race
  await tapWhenReady(setDone)
  await screen.findByRole('timer', {}, { timeout: 5000 })
  const card = screen.getByRole('region', { name })
  expect(within(card).getByRole('button', { name: /set 1 done, tap to edit$/ })).toBeTruthy()
  expect(screen.queryByText('Naya tu jeeta')).toBeNull()
})

test(
  'Saans: the last 3 seconds beat (a buzz each), and the voice coach says the next set at zero',
  { timeout: 30_000 },
  async () => {
    const vibrate = vi.fn((_pattern: VibratePattern) => true)
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })
    const speech = installSpeech([fakeVoice('en-US'), fakeVoice('en-IN')])
    const { name } = await trainedBefore([{ kg: 40, reps: 8 }])
    await updateSettings({ voice: true })
    render(<App />)
    await startWorkout()
    await setValue('Weight', 40)
    await setValue('Reps', 8)
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    const lubDubs = () => vibrate.mock.calls.filter(([p]) => String(p) === String(LUB_DUB)).length
    expect(lubDubs()).toBe(0)
    // Bring the end of rest close.
    const row = await getActiveSession()
    if (!row) throw new Error('no session')
    await setRest(row.id, Date.now() + 3200)
    // 3, 2, 1 and zero: four heartbeats.
    await waitFor(
      () => {
        expect(lubDubs()).toBe(4)
      },
      { timeout: 6000 },
    )
    await waitFor(() => {
      expect(speech.said.map((s) => s.text)).toContain(
        `Chalo Rutu. ${name}, set 2. 40 kilo, 8 reps.`,
      )
    })
    expect(speech.said.find((s) => s.text.startsWith('Chalo'))?.lang).toBe('en-IN')
    await new Promise((r) => setTimeout(r, 600))
    expect(lubDubs()).toBe(4) // once each, never repeated by later renders
  },
)

test(
  'the voice coach is silent when off, and for a rest that ended while the phone slept',
  { timeout: 30_000 },
  async () => {
    const speech = installSpeech([fakeVoice('en-IN')])
    await trainedBefore([{ kg: 40, reps: 8 }])
    render(<App />)
    await startWorkout()
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    const row = await getActiveSession()
    if (!row) throw new Error('no session')
    await setRest(row.id, Date.now() + 300)
    await screen.findByText('Rest khatam. Next set.', {}, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 300))
    expect(speech.said.filter((s) => s.text !== '')).toEqual([]) // off by default

    await updateSettings({ voice: true })
    await tapWhenReady(() => screen.getByRole('button', { name: 'Skip: end rest now' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    await setRest(row.id, Date.now() - 60_000) // ended a minute ago, unseen
    await screen.findByText('Rest khatam. Next set.', {}, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 300))
    expect(speech.said.filter((s) => s.text !== '')).toEqual([])
  },
)

/** Voice on, one set logged, and the rest about to end; returns the speech fake. */
async function restEndingWithVoice(sound: boolean) {
  const speech = installSpeech([fakeVoice('en-IN')])
  await trainedBefore([{ kg: 40, reps: 8 }])
  await updateSettings({ voice: true, sound })
  render(<App />)
  await startWorkout()
  await tapWhenReady(setDone)
  await screen.findByRole('timer', {}, { timeout: 5000 })
  const row = await getActiveSession()
  if (!row) throw new Error('no session')
  await setRest(row.id, Date.now() + 200)
  await screen.findByText('Rest khatam. Next set.', {}, { timeout: 5000 })
  return speech
}
const chalo = (speech: ReturnType<typeof installSpeech>) =>
  speech.said.filter((l) => l.text.startsWith('Chalo'))

test(
  'the voice coach never speaks after you leave: a line waiting for the chime is dropped',
  { timeout: 30_000 },
  async () => {
    const speech = await restEndingWithVoice(true)
    expect(chalo(speech)).toEqual([]) // still waiting for the chime's two notes
    window.location.hash = '#/'
    await waitFor(() => {
      expect(screen.queryByRole('timer')).toBeNull()
    })
    await new Promise((r) => setTimeout(r, 800))
    expect(chalo(speech)).toEqual([])
  },
)

test(
  'the voice coach is cut off when you leave the workout mid-line',
  { timeout: 30_000 },
  async () => {
    const speech = await restEndingWithVoice(false)
    await waitFor(() => {
      expect(chalo(speech)).toHaveLength(1)
    })
    const before = speech.synth.cancel.mock.calls.length
    window.location.hash = '#/'
    await waitFor(() => {
      expect(speech.synth.cancel.mock.calls.length).toBe(before + 1)
    })
  },
)

test('the voice coach stops when the rest is skipped', { timeout: 30_000 }, async () => {
  const speech = await restEndingWithVoice(false)
  await waitFor(() => {
    expect(chalo(speech)).toHaveLength(1)
  })
  const before = speech.synth.cancel.mock.calls.length
  await tapWhenReady(() => screen.getByRole('button', { name: 'Skip: end rest now' }))
  expect(speech.synth.cancel.mock.calls.length).toBe(before + 1)
})

test('the voice coach stops on Finish', { timeout: 30_000 }, async () => {
  const speech = await restEndingWithVoice(false)
  await waitFor(() => {
    expect(chalo(speech)).toHaveLength(1)
  })
  const before = speech.synth.cancel.mock.calls.length
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Haan, finish karo' }))
  expect(speech.synth.cancel.mock.calls.length).toBe(before + 1)
  await waitFor(() => {
    expect(window.location.hash).toMatch(/^#\/summary\//)
  })
  // Let Finish's own follow-up writes and the Summary's reads land before the next test's
  // deleteAllData closes the database under them (an unhandled DatabaseClosedError otherwise).
  await screen.findByRole('button', { name: 'Shukriya. Ghar chalo.' }, { timeout: 5000 })
  await waitFor(async () => {
    expect((await db.settings.toArray())[0]?.persistAsked).toBe(true)
  })
})

test(
  'hearts rise only for a tap that logs a set: a double tap is one set and one burst',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    const done = await startWorkout()
    const bursts = () =>
      [...panel().querySelectorAll('[data-burst]')].map((b) => b.getAttribute('data-burst'))
    expect(bursts()).toEqual([])
    fireEvent.click(done)
    fireEvent.click(done) // the second touch of a double tap
    await screen.findByRole('timer', {}, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 200))
    expect(await db.sets.count()).toBe(1)
    expect(bursts()).toEqual(['1'])
    await tapWhenReady(setDone)
    await waitFor(async () => {
      expect(await db.sets.count()).toBe(2)
    })
    expect(bursts()).toEqual(['2'])
  },
)

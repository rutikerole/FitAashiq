import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, saveProfileAndPlan, startSession } from '../../../db/repo.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

test('an early deload waits until the workout in progress is finished', async () => {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/plan'
  render(<App />)
  const deload = await screen.findByRole(
    'button',
    { name: 'Body ko break chahiye: deload now' },
    { timeout: 5000 },
  )
  expect((deload as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/Workout chal raha hai: finish karo/)).toBeTruthy()
})

test('a plan swap never offers what another slot of the same day already has', async () => {
  const profile = makeProfile({
    nickname: 'Rutu',
    goal: 'muscle',
    experience: 'intermediate',
    daysPerWeek: 4,
    sessionMinutes: 60,
    equipment: 'gym',
  })
  const plan = await saveProfileAndPlan(profile)
  const slots = plan.days.flatMap((d) => d.slots.map((s) => ({ s, day: d })))
  const index = slots.findIndex(
    ({ s, day }) => day.slots.filter((x) => x.region === s.region).indexOf(s) === 1,
  )
  const second = slots[index]
  if (!second) throw new Error('no day with two slots for one region')
  const first = second.day.slots.find((x) => x.region === second.s.region)
  if (!first) throw new Error('no first slot')
  window.location.hash = '#/plan'
  render(<App />)
  await screen.findByRole('heading', { name: 'Tumhara plan' }, { timeout: 5000 })
  const buttons = document.querySelectorAll<HTMLElement>('main ul li button')
  buttons[index]?.click()
  const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 })
  expect(dialog.textContent).toContain(exercise(second.s.exerciseId).name)
  expect(dialog.textContent).not.toContain(exercise(first.exerciseId).name)
})

test('plan days are cards: only the next day is open; a header opens and closes its day', async () => {
  const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 3 })
  const plan = await saveProfileAndPlan(profile)
  const { startSession: start, finishSession } = await import('../../../db/repo.ts')
  const done = await start({ plan, profile, units: 'metric' })
  await finishSession(done.id, db, Date.now() + 1000) // next up: day 2
  const { DAY_NAMES } = await import('../../../core/engine/split.ts')
  await db.settings.update('me', { motion: 'reduced' }) // the list goes at once, no fade
  try {
    window.location.hash = '#/plan'
    render(<App />)
    await screen.findByRole('heading', { name: 'Tumhara plan' }, { timeout: 5000 })
    await screen.findByRole('button', { expanded: true }, { timeout: 5000 }) // once stats know the next day
    const headers = screen.getAllByRole('button', { expanded: false })
    const open = screen.getAllByRole('button', { expanded: true })
    expect(open).toHaveLength(1)
    const day2 = plan.days[1]
    if (!day2) throw new Error('need two days')
    // The open day is the next one, says so, and shows its count and time.
    expect(
      screen.getByRole('button', {
        expanded: true,
        name: new RegExp(
          `^${DAY_NAMES[day2.kind]}, ?${String(day2.slots.length)} ex · ~\\d+ min, ?Next$`,
        ),
      }),
    ).toBe(open[0])
    const list = (b: HTMLElement) =>
      document.getElementById(b.getAttribute('aria-controls') ?? '') as HTMLElement
    expect(list(open[0] as HTMLElement).hidden).toBe(false)
    const first = headers[0] as HTMLElement
    expect(list(first).hidden).toBe(true)
    // Its swap buttons exist (hidden), so swapping works whichever day is open.
    expect(list(first).querySelectorAll('button')).toHaveLength(plan.days[0]?.slots.length ?? -1)
    fireEvent.click(first)
    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(list(first).hidden).toBe(false)
    fireEvent.click(first)
    expect(list(first).hidden).toBe(true)
  } finally {
    delete document.documentElement.dataset.motion
  }
})

test('closing a day fades its list out first (transform and opacity), inert, then hides it', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', daysPerWeek: 3 }))
  window.location.hash = '#/plan'
  render(<App />)
  const [open] = await screen.findAllByRole('button', { expanded: true }, { timeout: 5000 })
  if (!open) throw new Error('no open day')
  const list = document.getElementById(open.getAttribute('aria-controls') ?? '') as HTMLElement
  expect(list.dataset.state).toBe('open')
  expect(list.hasAttribute('inert')).toBe(false)
  fireEvent.click(open)
  expect(list.dataset.state).toBe('closing')
  expect(list.hidden).toBe(false)
  // Still painted for its fade, but closed: nothing in it can be tapped or focused.
  expect(list.hasAttribute('inert')).toBe(true)
  await waitFor(() => {
    expect(list.hidden).toBe(true)
  })
  expect(list.dataset.state).toBe('closed')
  // Opened again, it is live.
  fireEvent.click(open)
  expect(list.dataset.state).toBe('open')
  expect(list.hasAttribute('inert')).toBe(false)
})

test('"I\'m better now" that fails to save says so and can be pressed again', async () => {
  const profile = makeProfile({ nickname: 'Rutu' })
  await saveProfileAndPlan({ ...profile, health: { ...profile.health, unwell: true } })
  const repo = await import('../../../db/repo.ts')
  const spy = vi.spyOn(repo, 'rebuildPlan').mockRejectedValueOnce(new Error('QuotaExceededError'))
  window.location.hash = '#/'
  render(<App />)
  const better = await screen.findByRole('button', { name: 'I’m better now' }, { timeout: 5000 })
  fireEvent.click(better)
  await screen.findByText(/Plan update nahi hua \(QuotaExceededError\)/, {}, { timeout: 5000 })
  expect((better as HTMLButtonElement).disabled).toBe(false)
  spy.mockRestore()
})

test('clearing one safety screen guards the next one against the same double tap', async () => {
  await saveProfileAndPlan(
    makeProfile({
      health: {
        clearanceAdvised: true,
        locked: false,
        pregnant: true,
        unwell: true,
        clearedAt: null,
        screenedAt: 0,
      },
    }),
  )
  window.location.hash = '#/'
  render(<App />)
  const cleared = await screen.findByRole(
    'button',
    { name: /A doctor has cleared me/ },
    { timeout: 5000 },
  )
  await new Promise((r) => setTimeout(r, 400)) // read the screen; any earlier window has passed
  fireEvent.click(cleared, { detail: 1 })
  await screen.findByRole('button', { name: 'I’m better now' }, { timeout: 5000 })
  // The second touch lands on "I'm better now": the screen change armed the guard.
  expect(document.documentElement.hasAttribute('data-ghost')).toBe(true)
})

test('in a deload week, Home previews the lighter session the workout will really run', async () => {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const { startManualDeload } = await import('../../../db/repo.ts')
  await startManualDeload(plan.id)
  window.location.hash = '#/'
  render(<App />)
  await screen.findByText('Deload week · halka rakho', {}, { timeout: 5000 })
  const first = plan.days[0]?.slots[0]
  if (!first) throw new Error('empty day')
  const row = screen.getByText(exercise(first.exerciseId).name, { exact: false }).closest('li')
  expect(row?.textContent).toMatch(new RegExp(`^${String(Math.ceil(first.sets / 2))}×`))
})

test('a new version taking over never reloads a window mid-workout; it reloads after', async () => {
  const pwa = await import('../../../platform/pwaStore.ts')
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const session = await startSession({ plan, profile, units: 'metric' })
  window.location.hash = '#/workout'
  render(<App />)
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  act(() => {
    pwa.requestReload() // another window tapped "Update"
  })
  await new Promise((r) => setTimeout(r, 200))
  expect(reload).not.toHaveBeenCalled()
  const { discardSession } = await import('../../../db/repo.ts')
  await discardSession(session.id)
  await waitFor(
    () => {
      expect(reload).toHaveBeenCalledTimes(1)
    },
    { timeout: 3000 }, // a beat after the moment it becomes safe
  )
  reload.mockRestore()
})

test('"#/progressx" shows Home and says so: page title and current tab are Home\'s', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  window.location.hash = '#/progressx'
  render(<App />)
  await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
  await waitFor(() => {
    expect(document.title).toBe('Aaj · FitAashiq')
  })
  expect(screen.getByRole('link', { name: /Progress/ }).getAttribute('aria-current')).toBeNull()
  expect(screen.getByRole('link', { name: /Aaj/ }).getAttribute('aria-current')).toBe('page')
})

test('a new version from another window never reloads the middle of onboarding', async () => {
  const pwa = await import('../../../platform/pwaStore.ts')
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  window.location.hash = '#/'
  render(<App />)
  await screen.findByRole('button', { name: 'Chalo, shuru karein' }, { timeout: 5000 })
  act(() => {
    pwa.requestReload()
  })
  await new Promise((r) => setTimeout(r, 200))
  expect(reload).not.toHaveBeenCalled() // the answers so far are not saved yet
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' })) // onboarding finishes
  await new Promise((r) => setTimeout(r, 300))
  expect(reload).not.toHaveBeenCalled() // onboarding's own last steps still get to run
  await waitFor(
    () => {
      expect(reload).toHaveBeenCalledTimes(1)
    },
    { timeout: 3000 }, // a beat after the moment it becomes safe
  )
  reload.mockRestore()
})

test('the Update banner is not offered where it would only wait (editing details)', async () => {
  const pwa = await import('../../../platform/pwaStore.ts')
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  window.location.hash = '#/onboarding'
  render(<App />)
  await screen.findByRole('heading', { name: 'Tumhe kya bulayein?' }, { timeout: 5000 })
  act(() => {
    pwa.announceUpdate(() => undefined)
  })
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()
  window.location.hash = '#/'
  expect(await screen.findByRole('button', { name: 'Update' }, { timeout: 5000 })).toBeTruthy()
})

test('a pending reload checks again when it runs: lost signal before install waits for the connection', async () => {
  const pwa = await import('../../../platform/pwaStore.ts')
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  try {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
    window.location.hash = '#/'
    render(<App />)
    await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
    act(() => {
      pwa.requestReload() // decided while online
    })
    online.mockReturnValue(false) // then the signal goes (no service worker in jsdom)
    await new Promise((r) => setTimeout(r, 1500))
    expect(reload).not.toHaveBeenCalled()
    online.mockReturnValue(true)
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(reload).toHaveBeenCalledTimes(1)
  } finally {
    online.mockRestore()
    reload.mockRestore()
  }
})

test('on a graduation day Home previews the harder rung the workout will start, not the old one', async () => {
  const profile = makeProfile({
    nickname: 'Rutu',
    experience: 'beginner',
    daysPerWeek: 1,
    equipment: 'bodyweight',
    extras: ['pullup_bar'],
  })
  const plan = await saveProfileAndPlan(profile)
  const {
    startSession: start,
    logSet,
    finishSession,
    discardSession,
    previewSession,
  } = await import('../../../db/repo.ts')
  // Find a lift on the day with a harder rung that this kit allows.
  const first = await start({ plan, profile, units: 'metric' })
  const ladder = first.items.find((i) => {
    const e = exercise(i.exerciseId)
    return e.harder !== undefined && e.load === 'reps'
  })
  if (!ladder) throw new Error('no ladder lift on this day')
  // One session at the top of the range on every set earns the rung (beginner).
  for (let n = 0; n < ladder.prescription.sets; n++)
    await logSet(
      first,
      ladder,
      { kg: null, reps: ladder.prescription.range[1], sec: null, rir: 2 },
      'work',
      db,
      Date.now() + n,
    )
  await finishSession(first.id, db, Date.now() + 1000)
  const expected = (await previewSession({ plan, profile, units: 'metric' })).items.find(
    (i) => i.slotId === ladder.slotId,
  )
  if (!expected?.graduatedFrom) throw new Error('the rung was not earned in this setup')
  window.location.hash = '#/'
  // Every frame, from the first: the old rung must never be listed, not even for a moment.
  const oldName = exercise(ladder.exerciseId).name
  let flashed = false
  const watch = new MutationObserver(() => {
    for (const list of document.querySelectorAll('ol'))
      if (list.textContent.includes(oldName)) flashed = true
  })
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  render(<App />)
  expect(
    await screen.findByText(exercise(expected.exerciseId).name, {}, { timeout: 5000 }),
  ).toBeTruthy()
  watch.disconnect()
  expect(flashed).toBe(false)
  // And the workout really starts it.
  const started = await start({ plan, profile, units: 'metric' })
  expect(started.items.find((i) => i.slotId === ladder.slotId)?.exerciseId).toBe(
    expected.exerciseId,
  )
  await discardSession(started.id)
})

test('Home never paints day 1 while it works out which day is next (no wrong-day flash)', async () => {
  const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 3 })
  const plan = await saveProfileAndPlan(profile)
  const { startSession: start, logSet, finishSession } = await import('../../../db/repo.ts')
  const first = await start({ plan, profile, units: 'metric' })
  const item = first.items[0]
  if (!item) throw new Error('empty workout')
  await logSet(first, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', db, Date.now())
  await finishSession(first.id, db, Date.now() + 1000) // next up: day 2
  const { DAY_NAMES } = await import('../../../core/engine/split.ts')
  const [day1, day2] = [plan.days[0], plan.days[1]]
  if (!day1 || !day2 || day1.kind === day2.kind) throw new Error('need two different days')
  window.location.hash = '#/'
  let wrong = false
  const watch = new MutationObserver(() => {
    for (const h of document.querySelectorAll('h2'))
      if (h.textContent === DAY_NAMES[day1.kind]) wrong = true
  })
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  render(<App />)
  expect(await screen.findByText(DAY_NAMES[day2.kind], {}, { timeout: 5000 })).toBeTruthy()
  watch.disconnect()
  expect(wrong).toBe(false)
})

test('the waiting card says so to assistive tech (aria-busy reaches the element)', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  window.location.hash = '#/'
  let busy = false
  const watch = new MutationObserver(() => {
    if (
      document.querySelector('[aria-busy="true"]')?.textContent.includes("Loading today's workout")
    )
      busy = true
  })
  watch.observe(document.body, { childList: true, subtree: true, attributes: true })
  render(<App />)
  await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
  watch.disconnect()
  expect(busy).toBe(true)
})

test('a workout finished elsewhere never leaves the old list under the new day', async () => {
  const profile = makeProfile({ nickname: 'Rutu', daysPerWeek: 3 })
  const plan = await saveProfileAndPlan(profile)
  const { startSession: start } = await import('../../../db/repo.ts')
  // A finished row this Home never sees running (another tab's changes arriving together, or an
  // import): built, then removed, then written back finished in one write (pass 69).
  const s = await start({ plan, profile, units: 'metric' })
  const row = await db.sessions.get(s.id)
  if (!row) throw new Error('no session')
  await db.sessions.delete(s.id)
  window.location.hash = '#/'
  render(<App />)
  await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
  const { DAY_NAMES } = await import('../../../core/engine/split.ts')
  const day2 = plan.days[1]
  if (!day2) throw new Error('need two days')
  const oldList = document.querySelector('ol')?.textContent ?? ''
  let mixed = false
  const watch = new MutationObserver(() => {
    const heading = [...document.querySelectorAll('h2')].map((h) => h.textContent)
    if (
      heading.includes(DAY_NAMES[day2.kind]) &&
      document.querySelector('ol')?.textContent === oldList
    )
      mixed = true
  })
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  await act(async () => {
    await db.sessions.put({ ...row, status: 'done', endedAt: Date.now() })
  })
  await screen.findByText(DAY_NAMES[day2.kind], {}, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 300))
  watch.disconnect()
  expect(mixed).toBe(false)
})

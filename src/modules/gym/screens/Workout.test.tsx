import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { SHEET_GUARD_MS } from '../../../ui/components/Sheet.tsx'
import { exercise } from '../../../core/engine/candidates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  effortKey,
  effortOf,
  saveProfileAndPlan,
  swapInSession,
} from '../../../db/repo.ts'
import { candidates } from '../../../core/engine/candidates.ts'
import { contextFrom } from '../../../core/engine/context.ts'
import { render as render_ } from '../../../core/copy/pick.ts'
import { COPY } from '../../../core/data/copy.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
})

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
const setDone = () => screen.getByRole('button', { name: /Set done/ })
const effortButton = (group: HTMLElement, label: string) => () =>
  within(group).getByRole('button', { name: label })

test('a superset goes A1 → A2 with no rest, then rests once and returns to A1', async () => {
  const plan = await saveProfileAndPlan(
    makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
  )
  const first = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
  const [a1, a2] = first.map((s) => exercise(s.exerciseId).name)
  if (!a1 || !a2) throw new Error('day 1 should open with a superset A')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const card = await screen.findByRole('region', { name: a1 })
  expect(within(card).getByText(/Superset A1/)).toBeTruthy()
  fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
  await screen.findByText(/^A1 · Set 1 of/)

  await tapWhenReady(setDone)
  await screen.findByText(/^A2 · Set 1 of/)
  expect(screen.queryByRole('timer')).toBeNull()

  await tapWhenReady(setDone)
  await screen.findByText(/^A1 · Set 2 of/)
  await waitFor(() => {
    expect(screen.getByRole('timer')).toBeTruthy()
  })
})

test('a reload after A1 still goes to A2 (the flow is rebuilt from the logged sets)', async () => {
  const plan = await saveProfileAndPlan(
    makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
  )
  const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
  const [a1] = pair.map((s) => exercise(s.exerciseId).name)
  if (!a1) throw new Error('day 1 should open with a superset A')

  const first = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const card = await screen.findByRole('region', { name: a1 })
  fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
  await screen.findByText(/^A1 · Set 1 of/)
  await tapWhenReady(setDone)
  await screen.findByText(/^A2 · Set 1 of/)

  first.unmount() // the app is killed: in-memory focus is gone
  render(<App />)
  expect(await screen.findByText(/^A2 · Set 1 of/)).toBeTruthy()
})

test(
  'both halves of a superset get their effort question (the latest first)',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
    const [a1, a2] = pair.map((s) => exercise(s.exerciseId).name)
    if (!a1 || !a2) throw new Error('day 1 should open with a superset A')

    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // One set each, so the pair finishes in one round.
    for (const slot of pair) {
      const name = exercise(slot.exerciseId).name
      const card = await screen.findByRole('region', { name })
      for (let left = slot.sets; left > 1; left--) {
        fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
        await waitFor(() => {
          expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
        })
      }
    }
    const card = await screen.findByRole('region', { name: a1 })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^A1 · Set 1 of 1/)
    await tapWhenReady(setDone)
    await screen.findByText(/^A2 · Set 1 of 1/)
    await tapWhenReady(setDone)

    // Two IndexedDB writes (set, rest) happen first: give them more than the 1 s default.
    const slow = { timeout: 5000 }
    // Screen readers were told the rest started.
    expect(await screen.findByText(/Rest \d+ seconds\./, {}, slow)).toBeTruthy()
    const first = await screen.findByRole('group', { name: `How hard was ${a2}` }, slow)
    await tapWhenReady(effortButton(first, 'Sahi tha'))
    const second = await screen.findByRole('group', { name: `How hard was ${a1}` }, slow)
    await tapWhenReady(effortButton(second, 'Mushkil'))
    await waitFor(async () => {
      const row = (await db.sessions.toArray())[0]
      expect(Object.keys(row?.effort ?? {}).sort()).toEqual(
        pair.map((x) => effortKey(x.id, x.exerciseId)).sort(),
      )
    })
  },
)

test('a double tap on "Set done" logs one set; a tap after the screen moves on is never lost', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const done = await screen.findByRole('button', { name: /Set done/ })
  fireEvent.click(done)
  fireEvent.click(done) // same screen state: a double tap
  // Let every queued write land (the rest timer starts after the set is saved), then count.
  await screen.findByRole('timer', {}, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 200))
  expect(await db.sets.count()).toBe(1)
  await screen.findByText(/Set 2 of/, {}, { timeout: 5000 })
  await tapWhenReady(setDone)
  await waitFor(async () => {
    expect(await db.sets.count()).toBe(2)
  })
  await new Promise((r) => setTimeout(r, 200))
  expect(await db.sets.count()).toBe(2)
})

test('an unanswered effort question survives a reload', { timeout: 30_000 }, async () => {
  const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
  const slot = plan.days[0]?.slots[0]
  if (!slot) throw new Error('empty day')
  const name = exercise(slot.exerciseId).name
  const first = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  const card = await screen.findByRole('region', { name })
  for (let left = slot.sets; left > 1; left--) {
    fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
    await waitFor(() => {
      expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
    })
  }
  await tapWhenReady(setDone)
  await screen.findByRole('group', { name: `How hard was ${name}` }, { timeout: 5000 })
  first.unmount()
  render(<App />)
  expect(
    await screen.findByRole('group', { name: `How hard was ${name}` }, { timeout: 5000 }),
  ).toBeTruthy()
})

test('jumping between exercises never loses an effort question', { timeout: 30_000 }, async () => {
  const plan = await saveProfileAndPlan(
    makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
  )
  const day = plan.days[0]
  if (!day) throw new Error('no day')
  const paired = day.slots.filter((x) => x.pair === 'A' || x.pair === 'B')
  if (paired.length < 4) throw new Error('day 1 should have supersets A and B')
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  // One set each for A1, A2, B1, B2; then A1, B1, B2 out of order (A2 still open).
  for (const slot of paired) {
    const name = exercise(slot.exerciseId).name
    const card = await screen.findByRole('region', { name })
    for (let left = slot.sets; left > 1; left--) {
      fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
      await waitFor(() => {
        expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
      })
    }
  }
  const order = [paired[0], paired[2], paired[3]]
  for (const slot of order) {
    if (!slot) throw new Error('slot')
    const name = exercise(slot.exerciseId).name
    const card = screen.getByRole('region', { name })
    // A pick within the double-tap window after a set counts as a ghost tap: wait it out.
    await waitFor(() => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    // The set panel names the exercise too (card + panel).
    await waitFor(() => {
      expect(screen.getAllByText(name).length).toBeGreaterThanOrEqual(2)
    })
    await tapWhenReady(setDone)
    await waitFor(async () => {
      expect((await db.sets.toArray()).filter((x) => x.slotId === slot.id)).toHaveLength(1)
    })
  }
  // Answer whatever is asked until nothing is left. Each answer rates exactly one exercise,
  // and all three finished exercises end up rated: none of their questions was lost.
  for (let i = 0; i < 3; i++) {
    const group = await screen.findByRole('group', { name: /^How hard was / }, { timeout: 5000 })
    await tapWhenReady(effortButton(group, 'Sahi tha'))
    await waitFor(async () => {
      const row = (await db.sessions.toArray())[0]
      expect(Object.keys(row?.effort ?? {})).toHaveLength(i + 1)
    })
  }
  const row = (await db.sessions.toArray())[0]
  expect(Object.keys(row?.effort ?? {}).sort()).toEqual(
    order.map((x) => effortKey(x?.id ?? '', x?.exerciseId ?? '')).sort(),
  )
  // ...and the screen follows once the last rating has rendered.
  await waitFor(() => {
    expect(screen.queryByRole('group', { name: /^How hard was / })).toBeNull()
  })
})

test(
  'a double tap on an effort answer rates one exercise, not the next one too',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
    if (pair.length !== 2) throw new Error('day 1 should open with a superset A')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    for (const slot of pair) {
      const name = exercise(slot.exerciseId).name
      const card = await screen.findByRole('region', { name })
      for (let left = slot.sets; left > 1; left--) {
        fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
        await waitFor(() => {
          expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
        })
      }
    }
    const first = exercise(pair[0]?.exerciseId ?? '').name
    const card = await screen.findByRole('region', { name: first })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await tapWhenReady(setDone)
    await screen.findByText(/^A2 · Set 1 of 1/, {}, { timeout: 5000 })
    await tapWhenReady(setDone)
    const q1 = await screen.findByRole('group', { name: /^How hard was / }, { timeout: 5000 })
    const firstLabel = q1.getAttribute('aria-label')
    await tapWhenReady(effortButton(q1, 'Mushkil'))
    // A real second touch lands after the next question has replaced the first (44–102 ms on
    // a slow phone). Freeze the guard's clock so jsdom's speed can't decide the outcome.
    const t = performance.now()
    const frozen = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      const q2 = await screen.findByRole(
        'group',
        { name: (n) => n.startsWith('How hard was ') && n !== firstLabel },
        { timeout: 5000 },
      )
      fireEvent.click(within(q2).getByRole('button', { name: 'Mushkil' }))
      await new Promise((r) => setTimeout(r, 200))
      const row = (await db.sessions.toArray())[0]
      expect(Object.keys(row?.effort ?? {})).toHaveLength(1)
    } finally {
      frozen.mockRestore()
    }
  },
)

test(
  'after a reload the panel stays on the exercise in progress, not the first open one',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const b = plan.days[0]?.slots.filter((s) => s.pair === 'B') ?? []
    const [b1, b2] = b
    if (!b1 || !b2 || b1.sets < 2) throw new Error('day 1 should have a superset B')
    const b2name = exercise(b2.exerciseId).name
    const first = render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const card = await screen.findByRole('region', { name: b2name })
    for (let left = b2.sets; left > 1; left--) {
      fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${b2name}` }))
      await waitFor(() => {
        expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
      })
    }
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^B2 · Set 1 of 1/, {}, { timeout: 5000 })
    await tapWhenReady(setDone) // B2 finished: on to B1 with no rest
    await screen.findByText(/^B1 · Set 1 of/, {}, { timeout: 5000 })
    first.unmount()
    render(<App />)
    await screen.findByText(/^B1 · Set 1 of/, {}, { timeout: 5000 })
    await tapWhenReady(setDone) // B1 set 1; its partner is done, so it rests as straight sets
    expect(await screen.findByText(/^B1 · Set 2 of/, {}, { timeout: 5000 })).toBeTruthy()
  },
)

test(
  "a card picked while a set saves wins, and the announcement doesn't claim otherwise",
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const day = plan.days[0]
    const a1 = day?.slots.find((s) => s.pair === 'A')
    const b1 = day?.slots.find((s) => s.pair === 'B')
    if (!a1 || !b1) throw new Error('day 1 should have supersets A and B')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const a1card = await screen.findByRole('region', { name: exercise(a1.exerciseId).name })
    fireEvent.click(within(a1card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^A1 · Set 1 of/, {}, { timeout: 5000 })
    await waitFor(() => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    })
    const b1card = screen.getByRole('region', { name: exercise(b1.exerciseId).name })
    // The set is still saving when B1 is picked, after the double-tap window (a slow save):
    // the frozen clock makes "after the window" deterministic.
    const t = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(t)
    fireEvent.click(setDone())
    clock.mockReturnValue(t + 1000)
    fireEvent.click(within(b1card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    clock.mockRestore()
    await waitFor(async () => {
      expect((await db.sets.toArray()).filter((x) => x.slotId === a1.id)).toHaveLength(1)
    })
    expect(await screen.findByText(/^B1 · Set 1 of/, {}, { timeout: 5000 })).toBeTruthy()
    await screen.findByText('Set saved.', {}, { timeout: 5000 })
    expect(screen.queryByText(/^Superset: now A2/)).toBeNull()
  },
)

test(
  'keyboard focus never falls to the page when a set-panel control disappears; the skip link comes first',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('empty day')
    const name = exercise(slot.exerciseId).name
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // The skip link precedes everything else focusable on the screen, the header included.
    const skip = await screen.findByRole('link', { name: 'Seedha set panel pe jao' })
    const finish = screen.getByRole('button', { name: 'Finish' })
    expect(skip.compareDocumentPosition(finish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const card = await screen.findByRole('region', { name })
    for (let left = slot.sets; left > 1; left--) {
      fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
      await waitFor(() => {
        expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
      })
    }
    await tapWhenReady(setDone)
    const group = await screen.findByRole(
      'group',
      { name: `How hard was ${name}` },
      { timeout: 5000 },
    )
    const answer = within(group).getByRole('button', { name: 'Sahi tha' })
    await waitFor(() => {
      expect(answer.getAttribute('aria-disabled')).not.toBe('true')
    })
    answer.focus()
    fireEvent.click(answer)
    // While the guard is on, the answers say so (dimmed via aria-disabled).
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: `How hard was ${name}` })).toBeNull()
    })
    await waitFor(() => {
      expect(document.activeElement).not.toBe(document.body)
      expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(true)
    })
    // Skipping the rest removes the button that had focus: focus stays in the panel.
    const skipRest = screen.getByRole('button', { name: 'Skip: end rest now' })
    await waitFor(() => {
      expect(skipRest.getAttribute('aria-disabled')).not.toBe('true') // the guard has passed
    })
    skipRest.focus()
    fireEvent.click(skipRest)
    await waitFor(() => {
      expect(screen.queryByRole('timer')).toBeNull()
    })
    await waitFor(() => {
      expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(true)
    })
  },
)

test(
  'a set queued behind a slow save is counted with the set before it (rest follows afterSet)',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(
      makeProfile({ nickname: 'Rutu', sessionMinutes: 45, experience: 'intermediate' }),
    )
    const pair = plan.days[0]?.slots.filter((s) => s.pair === 'A') ?? []
    const [a1, a2] = pair
    if (!a1 || !a2) throw new Error('day 1 should open with a superset A')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const a1card = await screen.findByRole('region', { name: exercise(a1.exerciseId).name })
    fireEvent.click(within(a1card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await screen.findByText(/^A1 · Set 1 of/, {}, { timeout: 5000 })
    await waitFor(() => {
      expect(setDone().getAttribute('aria-disabled')).not.toBe('true')
    })
    // A1's save is still in flight when the guard window "passes" and A2 is tapped: the second
    // tap is queued and must see A1's set.
    const t = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      fireEvent.click(setDone())
      clock.mockReturnValue(t + 1000)
      const a2card = screen.getByRole('region', { name: exercise(a2.exerciseId).name })
      fireEvent.click(within(a2card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
      fireEvent.click(setDone())
      await waitFor(async () => {
        expect(await db.sets.count()).toBe(2)
      })
    } finally {
      clock.mockRestore()
    }
    // Both halves did one set: the pair rests once (afterSet), so a timer must be running.
    expect(await screen.findByRole('timer', {}, { timeout: 5000 })).toBeTruthy()
    const row = (await db.sessions.toArray())[0]
    expect(row?.restEndsAt).not.toBeNull()
  },
)

test(
  'focus: Skip rest activated between renders keeps focus in the panel; leaving on purpose is respected',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await tapWhenReady(setDone)
    await screen.findByRole('timer', {}, { timeout: 5000 })
    // Focus starts outside the panel, then Skip is focused and activated in the same tick.
    const skip = screen.getByRole('button', { name: 'Skip: end rest now' })
    await waitFor(() => {
      expect(skip.getAttribute('aria-disabled')).not.toBe('true') // the guard has passed
    })
    screen.getByRole('button', { name: 'Finish' }).focus()
    skip.focus()
    fireEvent.click(skip)
    await waitFor(() => {
      expect(screen.queryByRole('timer')).toBeNull()
    })
    await waitFor(() => {
      expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(true)
    })
    // The user leaves the panel on purpose (blank page): focus is not pulled back on re-render.
    ;(document.activeElement as HTMLElement).blur()
    await new Promise((r) => setTimeout(r, 1500)) // several re-renders (the clock ticks)
    expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(false)
  },
)

test(
  'the skip link follows the heading; rest controls share the guard; effort questions are announced',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('empty day')
    const name = exercise(slot.exerciseId).name
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // Focus lands on the heading on a new screen: the very next Tab stop is the skip link.
    // The workout screen loads lazily: wait for it before reading its heading.
    const skip = await screen.findByRole('link', { name: 'Seedha set panel pe jao' })
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const between = [...document.querySelectorAll<HTMLElement>('a[href], button')].filter(
      (el) =>
        heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING &&
        el.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(between).toEqual([])

    const card = await screen.findByRole('region', { name })
    for (let left = slot.sets; left > 1; left--) {
      fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
      await waitFor(() => {
        expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
      })
    }
    const t = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      fireEvent.click(setDone())
      // The rest bar appears under the finger: a tap on −15 inside the window does nothing.
      const minus = await screen.findByRole(
        'button',
        { name: '−15: rest 15 seconds less' },
        {
          timeout: 5000,
        },
      )
      const before = (await db.sessions.toArray())[0]?.restEndsAt
      expect(minus.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(minus)
      await new Promise((r) => setTimeout(r, 150))
      expect((await db.sessions.toArray())[0]?.restEndsAt).toBe(before)
    } finally {
      clock.mockRestore()
    }
    // The question that just appeared is announced with the rest.
    expect(
      await screen.findByText(
        new RegExp(`^${name} kaisa laga\\? Rest \\d+ seconds`),
        {},
        {
          timeout: 5000,
        },
      ),
    ).toBeTruthy()
  },
)

test(
  'a deliberate blur followed at once by a render does not pull focus back into the panel',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const other = plan.days[0]?.slots[1]
    if (!other) throw new Error('need two exercises')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    // The set panel appears once the logged sets have loaded.
    const done = await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    done.focus()
    done.blur() // the user leaves the panel on purpose
    // …and a render lands in the same tick (picking another exercise re-renders the panel).
    const card = screen.getByRole('region', { name: exercise(other.exerciseId).name })
    fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
    await new Promise((r) => setTimeout(r, 400))
    expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(false)
  },
)

test(
  'ghost taps: the second touch of a double tap on Skip lands on nothing',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const other = plan.days[0]?.slots[1]
    if (!other) throw new Error('need two exercises')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    await tapWhenReady(setDone)
    const skip = await screen.findByRole(
      'button',
      { name: 'Skip: end rest now' },
      { timeout: 5000 },
    )
    await waitFor(() => {
      expect(skip.getAttribute('aria-disabled')).not.toBe('true')
    })
    const t = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      fireEvent.click(skip)
      // The rest bar has closed; the second touch lands on another card's set.
      const card = screen.getByRole('region', { name: exercise(other.exerciseId).name })
      fireEvent.click(within(card).getAllByRole('button', { name: /: set 1$/ })[0] as HTMLElement)
      await new Promise((r) => setTimeout(r, 150))
      // The panel did not switch: it still shows the first exercise's next set.
      expect(screen.getByText(/^Set 2 of \d+/)).toBeTruthy()
    } finally {
      clock.mockRestore()
    }
  },
)

test(
  'an exercise swapped out mid-session is asked about and listed under its own name',
  { timeout: 30_000 },
  async () => {
    const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
    const plan = await saveProfileAndPlan(profile)
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('empty day')
    const x = exercise(slot.exerciseId)
    const y = candidates(slot.region, slot.role, contextFrom(profile)).find((e) => e.id !== x.id)
    if (!y) throw new Error('no alternative')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    await tapWhenReady(setDone) // one set of X, then X is swapped out for Y
    await screen.findByRole('timer', {}, { timeout: 5000 })
    const row = (await db.sessions.toArray())[0]
    if (!row) throw new Error('no session')
    await swapInSession(row, plan, slot.id, y.id, 'metric')
    const ask = await screen.findByRole(
      'group',
      { name: `How hard was ${x.name}` },
      {
        timeout: 5000,
      },
    )
    await tapWhenReady(effortButton(ask, 'Mushkil'))
    await waitFor(async () => {
      const r = (await db.sessions.toArray())[0]
      expect(r && effortOf(r, slot.id, x.id)).toBe('hard')
    })
    // Log one set of Y too, then finish: the summary lists X and Y separately.
    await tapWhenReady(() => screen.getByRole('button', { name: 'Skip: end rest now' }))
    await screen.findByText(new RegExp(`^Set 1 of`), {}, { timeout: 5000 })
    await tapWhenReady(setDone)
    await waitFor(async () => {
      expect(await db.sets.count()).toBe(2)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    const haan = await screen.findByRole('button', { name: 'Haan, finish karo' })
    // A sheet ignores clicks for a moment after it opens (double-tap guard): read, then tap.
    await new Promise((r) => setTimeout(r, SHEET_GUARD_MS + 50))
    fireEvent.click(haan)
    // The Summary screen loads lazily; its first load under coverage includes instrumenting it.
    const list = await screen.findByText('Exercises', {}, { timeout: 20_000 })
    const card = list.closest('section, div') ?? document.body
    await waitFor(() => {
      expect(within(card as HTMLElement).getByText(x.name)).toBeTruthy()
      expect(within(card as HTMLElement).getByText(y.name)).toBeTruthy()
    })
  },
)

test(
  'a blur to the page, then a tap without focus (iOS), does not pull focus back',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    await tapWhenReady(setDone)
    const minus = await screen.findByRole(
      'button',
      { name: '−15: rest 15 seconds less' },
      {
        timeout: 5000,
      },
    )
    await waitFor(() => {
      expect(minus.getAttribute('aria-disabled')).not.toBe('true')
    })
    minus.focus()
    minus.blur() // focus is on <body>: the person left the panel
    await new Promise((r) => setTimeout(r, 0))
    // Skip is tapped without taking focus (iOS Safari): the rest bar, and −15 with it, goes.
    fireEvent.click(screen.getByRole('button', { name: 'Skip: end rest now' }))
    await waitFor(() => {
      expect(screen.queryByRole('timer')).toBeNull()
    })
    await new Promise((r) => setTimeout(r, 300))
    expect(document.getElementById('set-panel')?.contains(document.activeElement)).toBe(false)
  },
)

test(
  'keyboard users are taken to a rating question when it appears',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('empty day')
    const name = exercise(slot.exerciseId).name
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    const card = await screen.findByRole('region', { name })
    for (let left = slot.sets; left > 1; left--) {
      fireEvent.click(within(card).getByRole('button', { name: `Remove a set from ${name}` }))
      await waitFor(() => {
        expect(within(card).getAllByRole('button', { name: /: set \d+$/ })).toHaveLength(left - 1)
      })
    }
    const done = await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    await waitFor(() => {
      expect(done.getAttribute('aria-disabled')).not.toBe('true')
    })
    done.focus()
    fireEvent.keyDown(done, { key: 'Enter' }) // a keyboard user
    fireEvent.click(done)
    const group = await screen.findByRole(
      'group',
      { name: `How hard was ${name}` },
      { timeout: 5000 },
    )
    await waitFor(() => {
      expect(group.contains(document.activeElement)).toBe(true)
    })
  },
)

test(
  'swap sheet: tapping an option and then "Hamesha" in one double tap does not change the plan',
  { timeout: 30_000 },
  async () => {
    const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('empty day')
    const name = exercise(slot.exerciseId).name
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: `Swap ${name}` }))
    const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, SHEET_GUARD_MS + 50)) // reading the options
    const option = dialog.querySelector<HTMLElement>('ul li button:not([aria-current])')
    if (!option) throw new Error('no alternative')
    const t = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(t)
    try {
      // Pointer taps (detail 1): keyboard clicks (detail 0) are deliberately never guarded.
      fireEvent.click(option, { detail: 1 })
      fireEvent.click(
        await within(dialog).findByRole('button', { name: /Hamesha/ }, { timeout: 5000 }),
        { detail: 1 },
      )
      await new Promise((r) => setTimeout(r, 200))
    } finally {
      clock.mockRestore()
    }
    expect((await db.plans.get(plan.id))?.days[0]?.slots[0]?.exerciseId).toBe(slot.exerciseId)
  },
)

test(
  'the one-step "nothing logged" discard checks the database, not the screen',
  { timeout: 30_000 },
  async () => {
    const profile = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
    await saveProfileAndPlan(profile)
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    const discard = await screen.findByRole('button', { name: 'Haan, discard' }, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, SHEET_GUARD_MS + 50))
    // A set exists in the database that this screen doesn't know about yet.
    const row = (await db.sessions.toArray())[0]
    const item = row?.items[0]
    if (!row || !item) throw new Error('no session')
    await db.sets.add({
      id: 'x1',
      sessionId: row.id,
      exerciseId: item.exerciseId,
      slotId: item.slotId,
      order: 0,
      kind: 'work',
      kg: 20,
      reps: 8,
      sec: null,
      rir: null,
      doneAt: Date.now(),
    })
    fireEvent.click(discard)
    await new Promise((r) => setTimeout(r, 300))
    expect(await db.sessions.count()).toBe(1)
    expect(await db.sets.count()).toBe(1)
  },
)

test(
  'the discard confirm puts focus on "Abhi nahi": a held Enter never reaches the delete button',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    await tapWhenReady(setDone)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /set 1 done/ })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    const link = await screen.findByRole(
      'button',
      { name: 'Yeh workout discard karo…' },
      { timeout: 5000 },
    )
    await new Promise((r) => setTimeout(r, 400)) // past the screen's own 350 ms tap guard
    link.focus()
    fireEvent.click(link, { detail: 0 }) // Enter
    await screen.findByRole('button', { name: /^Haan, 1 set delete karo/ }, { timeout: 5000 })
    expect(document.activeElement?.textContent).toBe('Abhi nahi, continue')
    // Key auto-repeat clicks whatever now has focus.
    fireEvent.click(document.activeElement as HTMLElement, { detail: 0 })
    await new Promise((r) => setTimeout(r, 300))
    expect(await db.sessions.count()).toBe(1)
    expect(await db.sets.count()).toBe(1)
  },
)

/** Logs every set but the last of the first exercise; returns the last-set line shown, if any. */
async function reachLastSet(health: Partial<ReturnType<typeof makeProfile>['health']> = {}) {
  const base = makeProfile({ nickname: 'Rutu', sessionMinutes: 60 })
  await saveProfileAndPlan({ ...base, health: { ...base.health, ...health } })
  const view = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
  await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
  const total = Number(/of (\d+)/.exec(screen.getByText(/^Set 1 of \d+/).textContent)?.[1])
  for (let n = 1; n < total; n++) {
    await tapWhenReady(setDone)
    fireEvent.click(await screen.findByRole('button', { name: 'Skip: end rest now' }))
    await screen.findByText(new RegExp(`^Set ${String(n + 1)} of`), {}, { timeout: 5000 })
  }
  await new Promise((r) => setTimeout(r, 300)) // the line is picked asynchronously
  const text = document.body.textContent
  const shown = COPY.filter((l) => l.m === 'last_set').find((l) => {
    const t = render_(l.t, { name: 'Rutu', sex: 'male', savage: true, exercise: '' })
    return text.includes(t.replace(/\{.*$/, '').slice(0, 14))
  })
  view.unmount()
  return shown ?? null
}

test(
  'pregnancy mode never gets a "sab kuch de do" last-set line, only gentle ones',
  { timeout: 60_000 },
  async () => {
    // Fixed randomness, so every part of the bank is drawn from.
    for (let r = 0; r < 4; r++) {
      const rand = vi.spyOn(Math, 'random').mockReturnValue(r / 4)
      await deleteAllData(db)
      window.location.hash = ''
      const line = await reachLastSet({ pregnant: true, clearedAt: Date.now() })
      rand.mockRestore()
      expect(line).not.toBeNull() // a line is shown...
      expect(line?.push).toBeUndefined() // ...and never one that pushes
    }
  },
)

test(
  'after a discard from the workout, Home never shows it as still running (not one frame)',
  { timeout: 30_000 },
  async () => {
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', sessionMinutes: 60 }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Workout shuru karo' }))
    await screen.findByRole('button', { name: /Set done/ }, { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    const discard = await screen.findByRole('button', { name: 'Haan, discard' }, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, SHEET_GUARD_MS + 50))
    let stale = false
    const watch = new MutationObserver(() => {
      if (window.location.hash === '#/' && screen.queryByRole('button', { name: 'Resume karo' }))
        stale = true
    })
    watch.observe(document.body, { childList: true, subtree: true, characterData: true })
    fireEvent.click(discard)
    await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
    watch.disconnect()
    expect(await db.sessions.count()).toBe(0)
    expect(stale).toBe(false)
  },
)

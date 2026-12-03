import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../../db/repo.ts'
import { forgetLocalState } from '../../../platform/localState.ts'
import { SAAL_SEEN_KEY } from './saalSeen.ts'

const DAY = 86_400_000
// Sixty workouts through the real database and App: slow on a loaded machine.

beforeEach(async () => {
  await deleteAllData(db)
  forgetLocalState()
  window.location.hash = ''
})

/** `count` finished workouts, `every` days apart, the last one `endsAgo` days ago. */
async function seed(count: number, every: number, endsAgo = 1) {
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  const first = Date.now() - (endsAgo + (count - 1) * every) * DAY
  for (let i = 0; i < count; i++) {
    const at = first + i * every * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      [0, 1, 2].map((order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId: 'barbell-back-squat',
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg: 60 + i,
        reps: 5,
        sec: null,
        rir: null,
        doneAt: at + order * 60_000,
      })),
    )
    await finishSession(s.id, db, at + 3_600_000)
  }
}

const open = async (hash: string) => {
  window.location.hash = hash
  render(<App />)
  await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
}

const story = () => screen.findByRole('main', { name: 'Saal bhar ka ishq' }, { timeout: 8000 })
const cardLabel = () => document.querySelector('[data-card]')?.getAttribute('aria-label')

test('under eight weeks the year is a gentle teaser, not thin stats', async () => {
  await seed(6, 3)
  await open('#/saal')
  expect(await screen.findByText('Abhi kahaani shuru hui hai', {}, { timeout: 8000 })).toBeTruthy()
  expect(screen.getByText(/2 hafte ho gaye/)).toBeTruthy()
  expect(document.querySelector('[data-card]')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Yeh card share karo' })).toBeNull()
}, 30_000)

test('a year is a story: arrows, taps and swipes move card by card, and each is read out', async () => {
  await seed(60, 4)
  await open('#/saal')
  await story()
  await waitFor(() => {
    expect(cardLabel()).toBe('Card 1 of 11')
  })
  const live = document.querySelector('[aria-live="polite"]')
  // Nothing is announced on arrival: the first card is the page.
  expect(live?.textContent).toBe('')

  act(() => {
    fireEvent.keyDown(window, { key: 'ArrowRight' })
  })
  expect(cardLabel()).toBe('Card 2 of 11')
  expect(live?.textContent).toMatch(/^Card 2 of 11\. Ishq calendar: 60 days/)

  fireEvent.click(screen.getByRole('button', { name: 'Agla card' }))
  expect(cardLabel()).toBe('Card 3 of 11')
  fireEvent.click(screen.getByRole('button', { name: 'Pichla card' }))
  expect(cardLabel()).toBe('Card 2 of 11')

  // A swipe left goes on; the click that ends it does not also count as a tap.
  const main = await story()
  fireEvent.pointerDown(main, { clientX: 300, clientY: 400 })
  fireEvent.pointerUp(main, { clientX: 120, clientY: 410 })
  fireEvent.click(screen.getByRole('button', { name: 'Agla card' }))
  expect(cardLabel()).toBe('Card 3 of 11')
  // A swipe right goes back.
  fireEvent.pointerDown(main, { clientX: 100, clientY: 400 })
  fireEvent.pointerUp(main, { clientX: 300, clientY: 400 })
  expect(cardLabel()).toBe('Card 2 of 11')

  // The ends hold still.
  act(() => {
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
  })
  expect(cardLabel()).toBe('Card 1 of 11')
  for (let i = 0; i < 15; i++)
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight' })
    })
  expect(cardLabel()).toBe('Card 11 of 11')
  expect(screen.getByRole('button', { name: 'Shuru se dekho' })).toBeTruthy()
}, 30_000)

test('every card has its words for a screen reader, and none carries the nickname', async () => {
  await seed(60, 4)
  await open('#/saal')
  const main = await story()
  await waitFor(() => {
    expect(cardLabel()).toBe('Card 1 of 11')
  })
  for (let i = 0; i < 11; i++) {
    const card = document.querySelector('[data-card]')
    if (!card) throw new Error('no card')
    const hidden = card.querySelector('.visually-hidden')
    expect(hidden?.textContent.length ?? 0).toBeGreaterThan(20)
    expect(main.textContent).not.toContain('Rutu')
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight' })
    })
  }
}, 30_000)

test('Share opens the card sheet for the card on screen', async () => {
  await seed(60, 4)
  await open('#/saal')
  await story()
  await waitFor(() => {
    expect(cardLabel()).toBe('Card 1 of 11')
  })
  act(() => {
    fireEvent.keyDown(window, { key: 'ArrowRight' })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Yeh card share karo' }))
  const sheet = await screen.findByRole('dialog', {}, { timeout: 8000 })
  expect(within(sheet).getByRole('heading', { name: 'Saal ka card' })).toBeTruthy()
  expect(within(sheet).getByRole('img').getAttribute('aria-label')).toMatch(
    /^Saal bhar ka ishq, card 2 of 11\. Ishq calendar/,
  )
  // The arrows belong to the sheet while it is open.
  act(() => {
    fireEvent.keyDown(window, { key: 'ArrowRight' })
  })
  expect(cardLabel()).toBe('Card 2 of 11')
}, 30_000)

test('Progress says "Naya" until the story is opened, then not', async () => {
  await seed(60, 4)
  await open('#/progress')
  const row = (await screen.findByText('Saal bhar ka ishq', {}, { timeout: 8000 })).closest('a')
  expect(row?.getAttribute('href')).toBe('#/saal')
  expect(within(row as HTMLElement).getByText('Naya')).toBeTruthy()
  expect(localStorage.getItem(SAAL_SEEN_KEY)).toBeNull()
  act(() => {
    window.location.hash = '#/saal'
  })
  await story()
  await waitFor(() => {
    expect(localStorage.getItem(SAAL_SEEN_KEY)).not.toBeNull()
  })
}, 30_000)

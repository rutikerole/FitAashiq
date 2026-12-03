// The story card is made for a public Instagram story: it must never carry the person's nickname
// (ADR-029), even when the summary greets them by name on screen.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../../db/repo.ts'
import { layoutStory, type Measure, type StoryInput } from '../../../ui/share/story.ts'

const drawn: StoryInput[] = []
vi.mock('../../../ui/share/render.ts', async (original) => ({
  ...(await original<typeof import('../../../ui/share/render.ts')>()),
  renderStory: (_canvas: HTMLCanvasElement, input: StoryInput) => {
    drawn.push(input)
    return Promise.reject(new Error('no canvas in jsdom'))
  },
}))

const NAME = 'Zorawar'
/** A stand-in for canvas.measureText, as in story.test.ts. */
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
  drawn.length = 0
  // The copy pick lands on "{name}, aaj ka din tumhara tha." (done-08: index 7 of the ten
  // workout_done lines open to someone without Savage mode or a sex given).
  vi.spyOn(Math, 'random').mockReturnValue(0.75)
  await db.settings.update('me', { motion: 'reduced' })
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** `count` finished workouts, two days apart; returns the last one's id. (The first workout ever
 * has its own lines, first_date: the default of two keeps these on workout_done.) */
async function seed(count = 2) {
  const profile = makeProfile({ nickname: NAME })
  const plan = await saveProfileAndPlan(profile)
  await db.settings.update('me', { motion: 'reduced' })
  let id = ''
  for (let i = 0; i < count; i++) {
    const at = Date.UTC(2026, 9, 1 + 2 * i, 12)
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.add({
      id: `${s.id}-0`,
      sessionId: s.id,
      exerciseId: 'barbell-bench-press',
      slotId: 'x',
      order: 0,
      kind: 'work',
      kg: 60,
      reps: 8,
      sec: null,
      rir: null,
      doneAt: at + 60_000,
    })
    await finishSession(s.id, db, at + 50 * 60_000)
    id = s.id
  }
  return id
}

/** Opens the card from this screen and returns every piece of text it would draw. */
async function cardText(): Promise<string[]> {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Story share karo' }, { timeout: 20_000 }),
  )
  await waitFor(
    () => {
      expect(drawn).toHaveLength(1)
    },
    { timeout: 10_000 },
  )
  const input = drawn[0] as StoryInput
  return layoutStory(input, measure).ops.flatMap((op) => (op.op === 'text' ? [op.text] : []))
}

test('a fresh summary greets by name on screen, and its card never shows the name', async () => {
  const id = await seed()
  window.location.hash = `#/summary/${id}`
  render(<App />)
  // On screen, the person is greeted by name.
  expect(
    await screen.findByText(`${NAME}, aaj ka din tumhara tha.`, {}, { timeout: 20_000 }),
  ).toBeTruthy()
  const texts = await cardText()
  expect(texts.join(' ')).toContain('“Aashiq, aaj ka din tumhara tha.”') // the same line
  expect(texts.filter((t) => t.includes(NAME))).toEqual([])
  expect(drawn[0]?.love).toBe('Aashiq, aaj ka din tumhara tha.')
})

test('a past workout’s card picks its line without the name too', async () => {
  const id = await seed()
  window.location.hash = `#/progress/session/${id}`
  render(<App />)
  const texts = await cardText()
  expect(texts.join(' ')).toContain('“Aashiq, aaj ka din tumhara tha.”')
  expect(texts.filter((t) => t.includes(NAME))).toEqual([])
})

test('the first date’s own line greets by name on screen, and not on its card', async () => {
  // "{name}, pehli date ho gayi. Ab yeh rishta chalega." (first-date-05: index 4 of the seven).
  vi.spyOn(Math, 'random').mockReturnValue(0.6)
  const id = await seed(1)
  window.location.hash = `#/summary/${id}`
  render(<App />)
  expect(
    await screen.findByText(
      `${NAME}, pehli date ho gayi. Ab yeh rishta chalega.`,
      {},
      { timeout: 20_000 },
    ),
  ).toBeTruthy()
  const texts = await cardText()
  expect(texts.join(' ')).toContain('“Aashiq, pehli date ho gayi. Ab yeh rishta chalega.”')
  expect(texts.filter((t) => t.includes(NAME))).toEqual([])
})

test('a review of the first date picks a first_date line for its card, without the name', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.6)
  const id = await seed(1)
  window.location.hash = `#/progress/session/${id}`
  render(<App />)
  const texts = await cardText()
  expect(texts.join(' ')).toContain('“Aashiq, pehli date ho gayi. Ab yeh rishta chalega.”')
  expect(texts.filter((t) => t.includes(NAME))).toEqual([])
})

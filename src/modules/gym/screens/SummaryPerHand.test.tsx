// A dumbbell pair's record is the weight of one dumbbell (src/core/perHand.ts). The records wall
// and the strength curve say "kg/haath" (read "kg per hand"); the summary's "Naye records" and the story card must say
// the same, or the card brags "Dumbbell Lateral Raise 12 kg" as if that were the whole load.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

/** A stand-in for canvas.measureText, as in story.test.ts. */
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = ''
  drawn.length = 0
})
afterEach(() => {
  vi.restoreAllMocks()
})

type Lift = [exerciseId: string, kg: number, reps: number]

/** Two finished workouts, two days apart; returns the second one's id. */
async function seed(first: Lift[], second: Lift[]): Promise<string> {
  const profile = makeProfile()
  const plan = await saveProfileAndPlan(profile)
  await db.settings.update('me', { motion: 'reduced' })
  let id = ''
  let at = Date.UTC(2026, 9, 1, 12)
  for (const lifts of [first, second]) {
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      lifts.map(([exerciseId, kg, reps], order) => ({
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
    id = s.id
    at += 2 * 86_400_000
  }
  return id
}

test(
  'a dumbbell pair’s record reads kg/haath (heard "per hand") in "Naye records" and on the story card; a barbell’s stays kg',
  { timeout: 30_000 },
  async () => {
    const id = await seed(
      [
        ['db-lateral-raise', 10, 12],
        ['barbell-bench-press', 60, 8],
      ],
      [
        ['db-lateral-raise', 12, 12],
        ['barbell-bench-press', 62.5, 8],
      ],
    )
    window.location.hash = `#/summary/${id}`
    render(<App />)
    const kicker = await screen.findByText('Naye records', {}, { timeout: 20_000 })
    const card = kicker.parentElement as HTMLElement
    /** A row's text as seen (screen-reader-only text left out) or as heard (decoration left out). */
    const row = (name: string, as: 'seen' | 'heard' = 'seen') => {
      const li = within(card).getByText(name).closest('li')?.cloneNode(true) as HTMLElement
      li.querySelectorAll(as === 'seen' ? '.visually-hidden' : '[aria-hidden="true"]').forEach(
        (n) => {
          n.remove()
        },
      )
      return li.textContent.replace(/\s+/g, ' ')
    }
    expect(row('Dumbbell Lateral Raise')).toContain('12 kg/haath · pehle 10 kg/haath')
    expect(row('Dumbbell Lateral Raise', 'heard')).toContain(
      '12 kg per hand · pehle 10 kg per hand',
    )
    expect(row('Dumbbell Lateral Raise', 'heard')).not.toContain('haath')
    expect(row('Barbell Bench Press')).toContain('62.5 kg · pehle 60 kg')
    expect(row('Barbell Bench Press', 'heard')).toContain('62.5 kg · pehle 60 kg')
    expect(row('Barbell Bench Press')).not.toContain('/haath')

    fireEvent.click(screen.getByRole('button', { name: 'Story share karo' }))
    await waitFor(
      () => {
        expect(drawn).toHaveLength(1)
      },
      { timeout: 10_000 },
    )
    const prs = Object.fromEntries((drawn[0]?.prs ?? []).map((p) => [p.name, p.value]))
    expect(prs).toEqual({
      'Dumbbell Lateral Raise': '12 kg/haath',
      'Barbell Bench Press': '62.5 kg',
    })
    // And the card really draws it, beside the name.
    const texts = layoutStory(drawn[0] as StoryInput, measure).ops.flatMap((op) =>
      op.op === 'text' ? [op.text] : [],
    )
    expect(texts).toContain('12 kg/haath')
    expect(texts).not.toContain('12 kg')
  },
)

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { AppContext } from '../../app/context.ts'
import { rishta, type Rishta } from '../../core/engine/rishta.ts'
import { makeProfile } from '../../core/test/fixtures.ts'
import { digest } from '../../core/stats/digest.ts'
import { bigNumber } from '../../core/stats/format.ts'
import { db, DEFAULT_SETTINGS } from '../../db/db.ts'
import { deleteAllData, finishSession, saveProfileAndPlan, startSession } from '../../db/repo.ts'
import { ToastContext } from '../components/toastContext.ts'
import type { ShareEnv } from './deliver.ts'
import { layoutCard, type CardSpec } from './render.ts'
import type { Measure } from './story.ts'

// jsdom has no 2D canvas: the cards are drawn in cards/draw tests. Here: which card, from what.
const drawn: CardSpec[] = []
vi.mock('./render.ts', async (original) => ({
  ...(await original<typeof import('./render.ts')>()),
  renderCard: (_canvas: HTMLCanvasElement, spec: CardSpec) => {
    drawn.push(spec)
    return Promise.resolve()
  },
  canvasToPng: () => Promise.resolve(new Blob(['png'], { type: 'image/png' })),
}))
const { RishtaCardSheet } = await import('./RishtaCardSheet.tsx')

const NAME = 'Zorawar'
const DAY = 86_400_000
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)
const env = { download: vi.fn() }
const toast = vi.fn()

/** Finished workouts `daysAgo` each, two bench sets of 60 × 8; returns the Rishta they make. */
async function seed(daysAgo: number[]): Promise<Rishta> {
  const profile = makeProfile({ nickname: NAME, age: 30 })
  const plan = await saveProfileAndPlan(profile)
  for (const d of daysAgo) {
    const at = Date.now() - d * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      [0, 1].map((order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId: 'barbell-bench-press',
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg: 60,
        reps: 8,
        sec: null,
        rir: null,
        doneAt: at + 60_000 * (order + 1),
      })),
    )
    await finishSession(s.id, db, at + 40 * 60_000)
  }
  const sessions = await db.sessions.where('status').equals('done').toArray()
  return rishta({
    sessions,
    sets: await db.sets.toArray(),
    goal: 3,
    paused: new Set(),
    noEstimate: () => false,
    now: Date.now(),
  })
}

function mount(
  r: Rishta,
  level: number,
  now?: number,
  opensOn: 'shaadi' | 'level' = level === 7 ? 'shaadi' : 'level',
  shareEnv: ShareEnv = env,
) {
  return render(
    <ToastContext value={toast}>
      <AppContext
        value={{
          loaded: true,
          profile: makeProfile({ nickname: NAME }),
          settings: DEFAULT_SETTINGS,
          plan: undefined,
          active: undefined,
        }}
      >
        <RishtaCardSheet
          rishta={r}
          level={level}
          opensOn={opensOn}
          onClose={vi.fn()}
          env={shareEnv}
          now={now}
        />
      </AppContext>
    </ToastContext>,
  )
}

const lastText = () =>
  layoutCard(drawn.at(-1) as CardSpec, measure)
    .ops.flatMap((o) => (o.op === 'text' ? [o.text] : []))
    .join(' | ')

beforeEach(async () => {
  await deleteAllData(db)
  drawn.length = 0
  toast.mockReset()
})

describe('the card from the ceremony', () => {
  test('below Saat Janam and before a year: the level card, from the Rishta itself', async () => {
    const r = await seed([3, 1])
    mount(r, 2)
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(drawn[0]).toEqual({
      kind: 'rishta',
      input: {
        level: 2,
        of: 7,
        name: 'Pehli Date',
        line: 'Pehli mulaqat ho gayi. Dil abhi bhi dhak-dhak.',
        dates: 2,
        pyaar: r.points,
        next: r.level === 2 ? (r.next?.name ?? null) : 'Dating',
      },
    })
    expect(screen.queryByRole('radiogroup')).toBeNull() // nothing to choose
    expect(screen.getByRole('heading', { name: 'Rishta card' })).toBeTruthy()
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      `Rishta card: level 2 of 7, Pehli Date. 2 dates, ${String(r.points)} pyaar.`,
    )
    expect(lastText()).not.toContain(NAME)
  })

  test('at Saat Janam: the shaadi card, with the Lifetime card’s own numbers', async () => {
    const r = await seed([20, 10, 2])
    mount(r, 7)
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    const life = digest(
      await db.sessions.where('status').equals('done').toArray(),
      await db.sets.toArray(),
    ).lifetime
    expect(drawn[0]).toEqual({
      kind: 'shaadi',
      input: {
        reason: 'saat_janam',
        dates: '3',
        datesWord: 'dates',
        baraat: `${bigNumber(life.kg)} kg`,
      },
    })
    expect(life.kg).toBe(3 * 2 * 60 * 8)
    expect(screen.getByRole('heading', { name: 'Shaadi card' })).toBeTruthy()
    expect(lastText()).toContain('Aashiq | weds | Barbell')
    expect(lastText()).toContain('2,880 kg')
    expect(lastText()).not.toContain(NAME)
    // The level card is still there, one tap away.
    fireEvent.click(screen.getByRole('radio', { name: 'Level card' }))
    await waitFor(() => {
      expect(drawn.at(-1)?.kind).toBe('rishta')
    })
    expect(lastText()).not.toContain(NAME)
  })

  test('a year after the first date, from the Rishta sheet: the shaadi card is offered first', async () => {
    const r = await seed([400, 2])
    mount(r, 3, undefined, 'shaadi')
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(drawn[0]).toMatchObject({ kind: 'shaadi', input: { reason: 'anniversary' } })
    expect(lastText()).toContain('EK SAAL SAATH')
    expect(screen.getByRole('radio', { name: 'Shaadi card' }).getAttribute('aria-checked')).toBe(
      'true',
    )
  })

  test('a year after the first date, from the ceremony below Saat Janam: the level card first', async () => {
    // The ceremony's button says "Rishta card banao": the sheet must open on that card, with
    // the shaadi card one tap away.
    const r = await seed([400, 2])
    mount(r, 3, undefined, 'level')
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(drawn[0]).toMatchObject({ kind: 'rishta', input: { level: 3 } })
    expect(screen.getByRole('heading', { name: 'Rishta card' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Level card' }).getAttribute('aria-checked')).toBe(
      'true',
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Shaadi card' }))
    await waitFor(() => {
      expect(drawn.at(-1)).toMatchObject({ kind: 'shaadi', input: { reason: 'anniversary' } })
    })
  })

  test('"Shaadi card banao" opens a sheet named "Shaadi card" from its first frame (pass 87)', async () => {
    // The history is read after the first render (about 1.8 s on a slow phone). Until then the
    // sheet carries the name of the card its button asked for, title and image alike.
    for (const [level, days] of [
      [7, [20, 10, 2]],
      [3, [400, 2]],
    ] as const) {
      const r = await seed([...days])
      drawn.length = 0
      const view = mount(r, level, undefined, 'shaadi')
      expect(drawn).toHaveLength(0) // still reading: nothing drawn yet
      expect(screen.getByRole('heading', { name: 'Shaadi card' })).toBeTruthy()
      expect(screen.queryByRole('heading', { name: 'Rishta card' })).toBeNull()
      expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
        'Shaadi card: Aashiq weds Barbell. Ban raha hai.',
      )
      expect(screen.getByText('Card ban raha hai…')).toBeTruthy()
      await waitFor(() => {
        expect(drawn).toHaveLength(1)
      })
      expect(screen.getByRole('heading', { name: 'Shaadi card' })).toBeTruthy()
      expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(
        /^Shaadi card: Aashiq weds Barbell\. \d+ dates ke baad\./,
      )
      view.unmount()
      await deleteAllData(db)
    }
  })

  test('"Rishta card banao" opens a sheet named "Rishta card" from its first frame', async () => {
    const r = await seed([400, 2])
    mount(r, 3, undefined, 'level')
    expect(screen.getByRole('heading', { name: 'Rishta card' })).toBeTruthy()
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Rishta card: level 3 of 7/)
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(screen.getByRole('heading', { name: 'Rishta card' })).toBeTruthy()
  })

  test('a shaadi card asked for but not offered after all (history unreadable): the level card, named so', async () => {
    const r = await seed([20, 10, 2])
    const spy = vi.spyOn(db.sets, 'toArray').mockRejectedValueOnce(new Error('read failed'))
    mount(r, 7, undefined, 'shaadi')
    expect(screen.getByRole('heading', { name: 'Shaadi card' })).toBeTruthy()
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(drawn[0]?.kind).toBe('rishta')
    expect(screen.getByRole('heading', { name: 'Rishta card' })).toBeTruthy()
    spy.mockRestore()
  })

  test('a day short of the year: no shaadi card yet', async () => {
    const r = await seed([10])
    const first = (await db.sessions.toArray())[0]?.startedAt ?? 0
    const d = new Date(first)
    const dayBefore = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()).getTime() - 1
    mount(r, 3, dayBefore)
    await waitFor(() => {
      expect(drawn).toHaveLength(1)
    })
    expect(drawn[0]?.kind).toBe('rishta')
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  test('the file is named for the card, never for the person', async () => {
    const r = await seed([20, 10, 2])
    mount(r, 7)
    const share = await screen.findByRole('button', { name: /PNG download karo/ })
    await waitFor(() => {
      expect(share.getAttribute('aria-disabled')).toBe('false')
    })
    fireEvent.click(share)
    await waitFor(() => {
      expect(env.download).toHaveBeenCalled()
    })
    const file = env.download.mock.calls.at(-1)?.[0] as File
    expect(file.name).toMatch(/^fitaashiq-\d{4}-\d\d-\d\d-aashiq-weds-barbell\.png$/)
    expect(file.name).not.toMatch(/zorawar/i)
  })

  test('a shared card’s toast names that card, never "Story"', async () => {
    const shareEnv: ShareEnv = {
      canShare: () => true,
      share: vi.fn(() => Promise.resolve()),
      download: vi.fn(),
    }
    const shareIt = async () => {
      const button = await screen.findByRole('button', { name: 'Share karo' })
      await waitFor(() => {
        expect(button.getAttribute('aria-disabled')).toBe('false')
      })
      fireEvent.click(button)
      await waitFor(() => {
        expect(toast).toHaveBeenCalled()
      })
    }
    const r = await seed([20, 10, 2])
    const a = mount(r, 2, undefined, 'level', shareEnv)
    await shareIt()
    expect(toast).toHaveBeenLastCalledWith('Rishta card chala gaya. Ab sabko pata hai!', 'love')
    a.unmount()
    toast.mockReset()
    mount(r, 7, undefined, 'shaadi', shareEnv)
    await shareIt()
    expect(toast).toHaveBeenLastCalledWith('Shaadi ka card bant gaya. Baraat taiyaar!', 'love')
    expect(toast.mock.calls.flat().join(' ')).not.toMatch(/Story/)
  })
})

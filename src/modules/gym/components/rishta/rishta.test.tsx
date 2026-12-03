import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from '../../../../app/App.tsx'
import { screenOf } from '../../../../app/router.ts'
import { weekKey } from '../../../../core/dates.ts'
import { makeProfile } from '../../../../core/test/fixtures.ts'
import { db } from '../../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  saveProfileAndPlan,
  startSession,
} from '../../../../db/repo.ts'
import { rishta } from '../../../../core/engine/rishta.ts'
import { ghostGuardActive } from '../../../../platform/ghostGuard.ts'
import { LEVEL_UP_MS, LevelUp } from './LevelUp.tsx'
import { LETTER_PREFIX, SEEN_KEY } from './seen.ts'

/** A Rishta with nothing earned yet (the ceremony only reads its next level). */
const START = rishta({
  sessions: [],
  sets: [],
  goal: 3,
  paused: new Set(),
  noEstimate: () => false,
  now: Date.now(),
})

const DAY = 86_400_000
const BENCH = 'barbell-bench-press'

beforeEach(async () => {
  await deleteAllData(db)
  localStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  delete document.documentElement.dataset.motion
})

/** Finished workouts, `daysAgo` each, with three bench sets; returns their start times. */
async function seed(daysAgo: number[], { active = false } = {}) {
  const profile = makeProfile({ nickname: 'Rutu', age: 30 })
  const plan = await saveProfileAndPlan(profile)
  const starts: number[] = []
  for (const d of daysAgo) {
    const at = Date.now() - d * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      [40, 40, 40].map((kg, order) => ({
        id: `${s.id}-${String(order)}`,
        sessionId: s.id,
        exerciseId: BENCH,
        slotId: 'x',
        order,
        kind: 'work' as const,
        kg,
        reps: 8,
        sec: null,
        rir: null,
        doneAt: at + 60_000 * (order + 1),
      })),
    )
    await finishSession(s.id, db, at + 3_600_000)
    starts.push(at)
  }
  if (active) await startSession({ plan, profile, units: 'metric' }, db, Date.now())
  return starts
}
/** The ceremony for this history has been seen: tests about other things start without it. */
const seen = (level: number, since: number | undefined) => {
  localStorage.setItem(SEEN_KEY, JSON.stringify({ level, since: since ?? null }))
}
const meter = () => screen.findByRole('button', { name: /^Rishta · level/ }, { timeout: 5000 })

describe('the Rishta meter on Home', () => {
  test('a new user is a Crush, 10 pyaar from Pehli Date, with every Yaadein to come', async () => {
    await seed([])
    render(<App />)
    const m = await meter()
    expect(m.textContent).toContain('Crush')
    // Drawn as "10 pyaar → Pehli Date"; read out as "10 pyaar to Pehli Date".
    expect(m.textContent).toContain('10 pyaar →')
    expect(m.textContent).toContain('Pehli Date')
    expect(screen.getByRole('button', { name: /10 pyaar to Pehli Date/ })).toBe(m)
    expect(m.textContent).toContain('level 1 of 7')
    const y = screen.getByRole('link', { name: /Yaadein/ })
    expect(y.getAttribute('href')).toBe('#/yaadein')
    expect(y.textContent).toContain('0/23')
    expect(screen.queryByRole('dialog', { name: 'Crush' })).toBeNull()
  })

  test('tapping it shows exactly how the pyaar adds up, rule by rule, and the ladder', async () => {
    const [first] = await seed([3])
    seen(2, first)
    render(<App />)
    fireEvent.click(await meter())
    const sheet = await screen.findByRole('dialog', { name: 'Rishta ka hisaab' })
    const row = within(sheet).getByRole('row', { name: /Har workout/ })
    expect(row.textContent).toContain('1 × 10')
    expect(row.textContent).toContain('+10')
    expect(within(sheet).getByRole('row', { name: /Naya record/ }).textContent).toContain('+0')
    expect(within(sheet).getByRole('row', { name: /Kul pyaar/ }).textContent).toContain('10')
    const now = within(sheet).getByRole('listitem', { current: 'step' })
    expect(now.textContent).toContain('Pehli Date')
    expect(within(sheet).getByText('120 pyaar')).toBeTruthy() // Dating, still to come
  })
  test('a plan rebuilt to more days takes back no kept week, and the sheet says why', async () => {
    // Last week: three workouts on the 3-day plan, its goal kept. Then rebuilt to 4 days.
    const monday = new Date()
    monday.setHours(10, 0, 0, 0)
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7)
    const [first] = await seed(
      [0, 1, 2].map((k) => (Date.now() - (monday.getTime() + k * DAY)) / DAY),
    )
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', age: 30, daysPerWeek: 4 }))
    seen(7, first)
    render(<App />)
    fireEvent.click(await meter())
    const sheet = await screen.findByRole('dialog', { name: 'Rishta ka hisaab' })
    const row = within(sheet).getByRole('row', { name: /Hafte ka vaada poora/ })
    expect(row.textContent).toContain('1 × 25')
    // One Hinglish line; "Kaise?" opens the engine's exact words, count included (ADR-027).
    expect(row.textContent).toContain('Har hafta jab vaada poora hua.')
    const how = within(row).getByText('Kaise?').closest('details')
    expect(how?.open).toBe(false)
    expect(how?.textContent).toContain(
      "A past week is judged by its own plan's goal when that was lower",
    )
    expect(how?.textContent).toContain("1 week was kept on an earlier plan's lower goal.")
    fireEvent.click(within(row).getByText('Kaise?'))
    expect(how?.open).toBe(true)
  })
})

describe('the history read', () => {
  test('going back to Home reuses it; a new workout reads it again', async () => {
    const [first] = await seed([3])
    seen(7, first)
    const one = render(<App />)
    expect((await meter()).textContent).toContain('Pehli Date')
    one.unmount()
    const read = vi.spyOn(db.sets, 'toArray')
    const two = render(<App />)
    expect((await meter()).textContent).toContain('Pehli Date')
    expect(read).not.toHaveBeenCalled() // nothing changed: two years of sets aren't read again
    two.unmount()
    await seed([1]) // another finished workout (a new plan and session)
    render(<App />)
    await waitFor(() => {
      expect(read).toHaveBeenCalled()
    })
  })
})

describe('the level-up ceremony', () => {
  test('a new level is celebrated once per device, with the PR haptic', async () => {
    const vibrate = vi.fn(() => true)
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })
    try {
      const [first] = await seed([1])
      const view = render(<App />)
      const dialog = await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 })
      expect(dialog.textContent).toContain('Rishta level up')
      expect(dialog.textContent).toContain('Level 2 of 7')
      // Not marked until it has been seen: dismissed, or its time ran out.
      expect(localStorage.getItem(SEEN_KEY)).toBeNull()
      await waitFor(
        () => {
          expect(vibrate).toHaveBeenCalledWith([24, 90, 40])
        },
        { timeout: 3000 },
      )
      fireEvent.click(within(dialog).getByRole('button', { name: 'Haan, pakka!' }))
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
      })
      expect(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}')).toEqual({ level: 2, since: first })
      view.unmount()
      render(<App />)
      await meter()
      await new Promise((r) => setTimeout(r, 300))
      expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
    } finally {
      Reflect.deleteProperty(navigator, 'vibrate')
    }
  })

  test('it goes by itself after a while, and then never eats the next tap', () => {
    vi.useFakeTimers()
    try {
      const onDone = vi.fn()
      render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={onDone} />)
      vi.advanceTimersByTime(LEVEL_UP_MS - 1)
      expect(onDone).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(onDone).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  test('gone by itself, the page beneath takes taps at once; closed by a tap, it is guarded', () => {
    vi.useFakeTimers()
    try {
      let t = 50_000
      vi.spyOn(performance, 'now').mockImplementation(() => t)
      const byTimer = render(
        <LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={vi.fn()} />,
      )
      t += 1000
      vi.advanceTimersByTime(LEVEL_UP_MS)
      byTimer.unmount() // Home removes it when onDone runs
      expect(ghostGuardActive(t)).toBe(false)
      const byTap = render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={vi.fn()} />)
      t += 1000
      fireEvent.click(screen.getByRole('button', { name: 'Haan, pakka!' }))
      byTap.unmount() // "Haan, pakka!" pressed: Home removes it at once
      expect(ghostGuardActive(t)).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  test('Esc and a tap outside the words dismiss it; the tap is guarded beneath', () => {
    let t = 80_000
    vi.spyOn(performance, 'now').mockImplementation(() => t)
    const esc = vi.fn()
    const a = render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={esc} />)
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(esc).toHaveBeenCalledTimes(1)
    a.unmount()
    const outside = vi.fn()
    const b = render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={outside} />)
    fireEvent.click(screen.getByText('Rishta level up')) // the words: nothing
    expect(outside).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('dialog'))
    expect(outside).toHaveBeenCalledTimes(1)
    t += 1000
    b.unmount()
    expect(ghostGuardActive(t)).toBe(true)
  })

  test('removed unseen (Home left under it), it is not done and guards nothing', () => {
    vi.useFakeTimers()
    try {
      let t = 90_000
      vi.spyOn(performance, 'now').mockImplementation(() => t)
      const onDone = vi.fn()
      const view = render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={onDone} />)
      t += 1000
      vi.advanceTimersByTime(50)
      view.unmount()
      vi.advanceTimersByTime(LEVEL_UP_MS)
      expect(onDone).not.toHaveBeenCalled()
      expect(ghostGuardActive(t)).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  test('its time runs out only on a visible page', () => {
    vi.useFakeTimers()
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    try {
      const onDone = vi.fn()
      render(<LevelUp rishta={START} level={2} onShown={vi.fn()} onDone={onDone} />)
      vi.advanceTimersByTime(LEVEL_UP_MS * 3)
      expect(onDone).not.toHaveBeenCalled()
      hidden.mockReturnValue('visible')
      vi.advanceTimersByTime(LEVEL_UP_MS)
      expect(onDone).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  test('Start tapped as it appears: the ceremony is not used up, and waits for the next visit', async () => {
    const [first] = await seed([1])
    const view = render(<App />)
    await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 })
    // The tap meant for Start lands: the next screen opens, and Home (with the ceremony) goes.
    window.location.hash = '#/progress'
    await screen.findByRole('heading', { name: 'Progress', level: 1 }, { timeout: 5000 })
    expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
    expect(localStorage.getItem(SEEN_KEY)).toBeNull()
    view.unmount()
    window.location.hash = '#/'
    render(<App />)
    const again = await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 })
    await new Promise((r) => setTimeout(r, 400)) // past the opening guard
    fireEvent.click(within(again).getByRole('button', { name: 'Haan, pakka!' }))
    expect(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}')).toEqual({ level: 2, since: first })
  })

  test('never over a running workout', async () => {
    await seed([1], { active: true })
    render(<App />)
    expect(await screen.findByText('Workout chal raha hai', {}, { timeout: 5000 })).toBeTruthy()
    await meter()
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('dialog', { name: 'Pehli Date' })).toBeNull()
  })

  test('a different history (everything deleted, another backup) celebrates anew', async () => {
    seen(7, 12345)
    await seed([1])
    render(<App />)
    expect(
      await screen.findByRole('dialog', { name: 'Pehli Date' }, { timeout: 5000 }),
    ).toBeTruthy()
  })

  test('the sheet can replay the moment', async () => {
    const [first] = await seed([2])
    seen(2, first)
    render(<App />)
    fireEvent.click(await meter())
    const sheet = await screen.findByRole('dialog', { name: 'Rishta ka hisaab' })
    await new Promise((r) => setTimeout(r, 300)) // past the sheet's double-tap guard
    fireEvent.click(within(sheet).getByRole('button', { name: 'Woh pal dobara jiyo' }))
    expect(await screen.findByRole('dialog', { name: 'Pehli Date' })).toBeTruthy()
  })
})

describe('muscle chitthi', () => {
  test('a muscle that waited 8+ days writes; it opens, is read out, and goes for the week', async () => {
    const [first] = await seed([10])
    seen(2, first)
    await db.settings.update('me', { motion: 'reduced' }) // opens at once
    const view = render(<App />)
    const envelope = await screen.findByRole(
      'button',
      { name: /Chitthi aayi hai/ },
      { timeout: 5000 },
    )
    expect(envelope.textContent).toMatch(
      /(Tumhari Chest|Tumhare Kandhe|Tumhare Triceps) ne chitthi likhi hai/,
    )
    expect(envelope.textContent).toContain('Kholo')
    fireEvent.click(envelope)
    const letter = await screen.findByRole('article', { name: /Chitthi from/ })
    expect(letter.textContent).toContain('Dear Rutu,')
    expect(letter.textContent).toMatch(/— (Tumhari Chest|Tumhare Kandhe|Tumhare Triceps)/)
    await waitFor(() => {
      expect(document.activeElement).toBe(letter)
    })
    fireEvent.click(within(letter).getByRole('button', { name: 'Dil se shukriya' }))
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: /Chitthi from/ })).toBeNull()
    })
    expect(localStorage.getItem(LETTER_PREFIX + weekKey(Date.now()))).toBe('1')
    view.unmount()
    render(<App />)
    await meter()
    expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
  })

  test('it can be put away unopened', async () => {
    const [first] = await seed([10])
    seen(2, first)
    render(<App />)
    await screen.findByRole('button', { name: /Chitthi aayi hai/ }, { timeout: 5000 })
    const away = screen.getByRole('button', { name: 'Chitthi hatao' })
    away.focus() // a keyboard user: the pressed control goes, focus moves on to the meter
    fireEvent.click(away)
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
    })
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Rishta · level/ }))
    })
  })

  test('a week paused for illness gets no "we miss you" letter', async () => {
    const [first] = await seed([10])
    seen(2, first)
    await db.weekFlags.put({ week: weekKey(Date.now()), reason: 'sick' })
    render(<App />)
    await meter()
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
  })

  test('last week paused for travel, back this week: still no "we miss you" letter', async () => {
    const [first] = await seed([10])
    seen(2, first)
    await db.weekFlags.put({ week: weekKey(Date.now() - 7 * DAY), reason: 'travel' })
    render(<App />)
    await meter()
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
  })

  test('once shown, the week’s letter stays word for word (its days do not tick on)', async () => {
    const [first] = await seed([10])
    seen(2, first)
    await db.settings.update('me', { motion: 'reduced' })
    const week = weekKey(Date.now())
    // Shown earlier this week, when the wait was 8 days.
    const before = { id: 'miss-01', from: 'chest', days: 8, since: first }
    localStorage.setItem(`${LETTER_PREFIX}${week}:shown`, JSON.stringify(before))
    render(<App />)
    fireEvent.click(
      await screen.findByRole('button', { name: /Chitthi aayi hai/ }, { timeout: 5000 }),
    )
    const letter = await screen.findByRole('article', { name: /Chitthi from/ })
    expect(letter.textContent).toContain('8 din ho gaye.')
    expect(letter.textContent).toContain('Tumhari Chest')
    expect(JSON.parse(localStorage.getItem(`${LETTER_PREFIX}${week}:shown`) ?? '{}')).toEqual(
      before,
    )
  })

  test('a letter shown is remembered for the week', async () => {
    const [first] = await seed([10])
    seen(2, first)
    render(<App />)
    await screen.findByRole('button', { name: /Chitthi aayi hai/ }, { timeout: 5000 })
    const kept = JSON.parse(
      localStorage.getItem(`${LETTER_PREFIX}${weekKey(Date.now())}:shown`) ?? '{}',
    ) as { id?: string; days?: number; since?: number }
    expect(kept.id).toMatch(/^miss-/)
    expect(kept.days).toBe(10)
  })

  test('nothing to say, no letter (trained yesterday)', async () => {
    const [first] = await seed([1])
    seen(2, first)
    render(<App />)
    await meter()
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('button', { name: /Chitthi aayi hai/ })).toBeNull()
  })
})

describe('Yaadein', () => {
  test('the route is its own page under the Aaj tab', () => {
    expect(screenOf('/yaadein')).toEqual({ title: 'Yaadein', tab: '/' })
  })

  test('earned badges with their dates, the rest with hints and progress', async () => {
    const [first] = await seed([2])
    seen(2, first)
    window.location.hash = '#/yaadein'
    render(<App />)
    expect(
      await screen.findByRole('heading', { name: 'Yaadein', level: 1 }, { timeout: 5000 }),
    ).toBeTruthy()
    const got = await screen.findByRole('region', { name: 'Mil gayi' })
    const pehla = within(got).getByRole('heading', { name: 'Pehla Pyaar' }).closest('li')
    expect(pehla?.textContent).toContain('Pehli mulaqat kabhi bhooli nahi jaati.')
    expect(pehla?.textContent).toContain(
      new Date(first ?? 0).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    )
    const left = screen.getByRole('region', { name: 'Abhi baaki' })
    const das = within(left).getByRole('heading', { name: 'Das Mulaqatein' }).closest('li')
    expect(das?.textContent).toContain('10 workouts poore karo.')
    expect(das?.textContent).toContain('1/10')
    // A one-step badge shows no "0/1" bar.
    const wapsi = within(left).getByRole('heading', { name: 'Wapsi' }).closest('li')
    expect(wapsi?.textContent).not.toMatch(/\d\/\d/)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(window.location.hash).toBe('#/')
  })

  test('each kind of memory wears its own gold edge', async () => {
    await seed([])
    window.location.hash = '#/yaadein'
    render(<App />)
    const left = await screen.findByRole('region', { name: 'Abhi baaki' }, { timeout: 5000 })
    const edge = (name: string) =>
      within(left)
        .getByRole('heading', { name })
        .closest('li')
        ?.querySelector('[data-edge]')
        ?.getAttribute('data-edge')
    expect(edge('Pehla Pyaar')).toBe('count')
    expect(edge('Hazaar Sets')).toBe('volume')
    expect(edge('Pehla Record')).toBe('record')
    expect(edge('Teen Mahine Ka Saath')).toBe('calendar')
    expect(edge('Subah Ka Tara')).toBe('time')
    expect(edge('Wapsi')).toBe('journey')
    const kinds = new Set(
      [...left.querySelectorAll('[data-edge]')].map((e) => e.getAttribute('data-edge')),
    )
    expect(kinds.size).toBe(6)
  })

  test('a brand-new user sees every badge still to come', async () => {
    await seed([])
    window.location.hash = '#/yaadein'
    render(<App />)
    await screen.findByRole('heading', { name: 'Yaadein', level: 1 }, { timeout: 5000 })
    expect(await screen.findByText(/Pehli wali bas ek date door hai/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Mil gayi' })).toBeNull()
    expect(
      within(screen.getByRole('region', { name: 'Abhi baaki' })).getAllByRole('listitem'),
    ).toHaveLength(23)
  })

  test('the kilo badges are told in pounds to someone who logs in pounds', async () => {
    const [first] = await seed([2]) // 3 × 40 kg × 8 = 960 kg = 2,116 lb
    seen(2, first)
    await db.settings.update('me', { units: 'imperial' })
    window.location.hash = '#/yaadein'
    render(<App />)
    const left = await screen.findByRole('region', { name: 'Abhi baaki' }, { timeout: 5000 })
    const ten = within(left).getByRole('heading', { name: '10 Tonne Club' }).closest('li')
    expect(ten?.textContent).toContain('Kul 22,046 lb uthao (weight × reps).')
    expect(ten?.textContent).toContain('2,116/22,046')
    expect(ten?.textContent).not.toContain('kg')
  })
})

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { addDays, weekStart } from '../../../core/dates.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import type { Profile } from '../../../core/types.ts'
import { db } from '../../../db/db.ts'
import {
  deleteAllData,
  finishSession,
  pauseWeek,
  saveProfileAndPlan,
  startSession,
} from '../../../db/repo.ts'
import { resetCountUps } from '../components/progress/countUpMemory.ts'

beforeEach(async () => {
  await deleteAllData(db)
  resetCountUps()
  window.location.hash = ''
})

const BENCH = 'barbell-bench-press'
const SQUAT = 'barbell-back-squat'
const DAY = 86_400_000

type Lift = [exerciseId: string, kg: number, reps: number]

/** Finished sessions at the given times, each with the given working sets. */
async function seedAt(sessions: { at: number; sets: Lift[] }[], profile: Partial<Profile> = {}) {
  const plan = await saveProfileAndPlan(makeProfile({ nickname: 'Rutu', ...profile }))
  const ids: string[] = []
  for (const { at, sets } of sessions) {
    const s = await startSession({ plan, profile: makeProfile(profile), units: 'metric' }, db, at)
    await db.sets.bulkAdd(
      sets.map(([exerciseId, kg, reps], order) => ({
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
        doneAt: at + order,
      })),
    )
    await finishSession(s.id, db, at + 3_600_000)
    ids.push(s.id)
  }
  return ids
}

/** Finished sessions two days apart from 1 Oct 2026, each with the given bench sets (kg × reps). */
async function seed(sessions: [number, number][][], age = 30) {
  return seedAt(
    sessions.map((sets, i) => ({
      at: Date.UTC(2026, 9, 1, 12) + i * 2 * DAY,
      sets: sets.map(([kg, reps]) => [BENCH, kg, reps] as Lift),
    })),
    { age },
  )
}

const open = async (hash: string) => {
  window.location.hash = hash
  render(<App />)
  await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
}

test('a failed attempt saved as 0 reps is not the record', async () => {
  await seed([[[100, 5]], [[120, 0]]])
  await open('#/progress')
  const row = (await screen.findByText('Barbell Bench Press', {}, { timeout: 5000 })).closest('a')
  if (!row) throw new Error('no record row')
  // The record is the e1RM of 100 × 5, traced to that set; the 0-rep 120 kg counts for nothing.
  expect(within(row).getByText('116.7 kg')).toBeTruthy()
  expect(within(row).getByText(/100 × 5/)).toBeTruthy()
  expect(within(row).queryByText(/120/)).toBeNull()
})

test('high-rep sessions switch the chart to heaviest weight, never mixing in raw kg', async () => {
  await seed([[[12, 12]], [[14, 10]]])
  await open(`#/progress/exercise/${BENCH}`)
  expect(await screen.findByText('Heaviest weight per session', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.getAllByText('14 kg').length).toBeGreaterThan(0)
  expect(screen.queryByText(/18\.7/)).toBeNull() // not 14 × 10 as an e1RM
})

test('a session of only failed (0-rep) sets is left out of the chart, not plotted as zero', async () => {
  await seed([[[60, 5]], [[62.5, 5]], [[70, 0]]])
  await open(`#/progress/exercise/${BENCH}`)
  expect(
    await screen.findByText('Best estimated 1RM per session', {}, { timeout: 5000 }),
  ).toBeTruthy()
  expect(screen.getAllByText('72.9 kg').length).toBeGreaterThan(0) // 62.5 × 5, the best real session
  const slider = screen.getByRole('slider')
  expect(slider.getAttribute('aria-valuemax')).toBe('2') // two sessions, not three
  expect(screen.queryByText(/^0 kg/)).toBeNull()
})

test('a teen sees no estimated 1RM: records and the chart use real weights (ADR-010)', async () => {
  await seed([[[40, 8]], [[42.5, 8]]], 16)
  await open('#/progress')
  await screen.findByText('Barbell Bench Press', {}, { timeout: 5000 })
  expect(screen.queryByText(/e1RM/)).toBeNull()
  expect(screen.getByText('42.5 kg')).toBeTruthy()
  expect(screen.getByText(/heavier/)).toBeTruthy()
  cleanup()
  await open(`#/progress/exercise/${BENCH}`)
  expect(await screen.findByText('Heaviest weight per session', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.queryByText(/1RM/)).toBeNull()
  expect(screen.getByRole('slider').getAttribute('aria-label')).not.toMatch(/1RM/)
})

test('an old review keeps the records it had: an age edit to 18 adds no e1RM to a teen session', async () => {
  await seed([[[40, 8]], [[40, 9]]], 16)
  const { getProfile, rebuildPlan } = await import('../../../db/repo.ts')
  const teen = await getProfile()
  if (!teen) throw new Error('no profile')
  await rebuildPlan({ ...teen, age: 18 })
  const sessions = (await db.sessions.toArray()).sort((a, b) => a.startedAt - b.startedAt)
  window.location.hash = `#/progress/session/${sessions[1]?.id ?? ''}`
  render(<App />)
  await screen.findByText(/Barbell Bench Press/, {}, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 300))
  expect(screen.queryByText(/e1RM/)).toBeNull()
})

test('the exercise page demo can be paused (a looping animation, WCAG 2.2.2)', async () => {
  await seed([[[40, 8]]])
  await open(`#/progress/exercise/${BENCH}`)
  const pause = await screen.findByRole('button', { name: 'Pause demo' }, { timeout: 5000 })
  pause.click()
  expect(await screen.findByRole('button', { name: 'Play demo' })).toBeTruthy()
})

test('reduced motion: the start/end demo fits the screen and offers no pause for nothing', async () => {
  await seed([[[40, 8]]])
  await db.settings.update('me', { motion: 'reduced' }) // More → Motion → Reduced
  try {
    window.location.hash = `#/progress/exercise/${BENCH}`
    render(<App />)
    const demo = await screen.findByRole(
      'img',
      { name: /Start and end positions/ },
      { timeout: 5000 },
    )
    expect(demo.getAttribute('width')).toBe('100%')
    expect(screen.queryByRole('button', { name: /Pause demo|Play demo/ })).toBeNull()
  } finally {
    delete document.documentElement.dataset.motion
  }
}, 15_000)

// ---------- Ishq Calendar ----------

const today = () => new Date(new Date().setHours(9, 0, 0, 0)).getTime()
/** "Monday 30 November 2026", as the calendar says it. */
const long = (t: number) =>
  new Date(t)
    .toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    .replace(',', '')

test('calendar: 53 weeks × 7 days, today marked, one tab stop on today', async () => {
  await seedAt([{ at: today(), sets: [[BENCH, 60, 8]] }])
  await open('#/progress')
  const grid = await screen.findByRole('grid', { name: /Ishq calendar/ }, { timeout: 5000 })
  const cells = within(grid).getAllByRole('gridcell')
  expect(cells).toHaveLength(371)
  expect(within(grid).getAllByRole('row')).toHaveLength(7)
  const now = cells.filter((c) => c.getAttribute('aria-current') === 'date')
  expect(now).toHaveLength(1)
  expect(now[0]?.getAttribute('aria-label')).toMatch(/today, 1 set, /)
  expect(cells.filter((c) => c.tabIndex === 0)).toEqual(now)
})

test('calendar: each day says its date, sets and workout; rest days say so', async () => {
  const at = addDays(today(), -9)
  await seedAt([
    {
      at,
      sets: [
        [BENCH, 60, 8],
        [BENCH, 60, 8],
        [SQUAT, 80, 5],
      ],
    },
  ])
  await open('#/progress')
  const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
  const cell = within(grid).getByRole('gridcell', { name: new RegExp(`^${long(at)}, 3 sets, `) })
  expect(cell.getAttribute('aria-label')).toMatch(/Full body|Upper|Lower|Push|Pull|Legs/)
  expect(
    within(grid).getByRole('gridcell', { name: `${long(addDays(at, -1))}, rest day` }),
  ).toBeTruthy()
})

test('calendar: arrows move by week and day, never past today; Enter opens that day’s workout', async () => {
  const lastWeek = addDays(today(), -7)
  const [id] = await seedAt([{ at: lastWeek, sets: [[BENCH, 60, 8]] }])
  await open('#/progress')
  const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
  const focused = () =>
    within(grid)
      .getAllByRole('gridcell')
      .find((c) => c.tabIndex === 0)
  const start = focused()
  if (!start) throw new Error('no tab stop')
  start.focus()
  fireEvent.keyDown(start, { key: 'ArrowRight' }) // next week: still today (clamped)
  expect(focused()?.getAttribute('aria-current')).toBe('date')
  fireEvent.keyDown(focused() as HTMLElement, { key: 'ArrowLeft' })
  const there = focused()
  expect(there?.getAttribute('aria-label')).toMatch(/1 set/)
  expect(document.activeElement).toBe(there)
  fireEvent.keyDown(there as HTMLElement, { key: 'ArrowUp' })
  fireEvent.keyDown(focused() as HTMLElement, { key: 'ArrowDown' })
  expect(focused()).toBe(there)
  fireEvent.keyDown(there as HTMLElement, { key: 'Enter' })
  await waitFor(() => {
    expect(window.location.hash).toBe(`#/progress/session/${id ?? ''}`)
  })
})

test('calendar: a tap on a day with two workouts opens the bigger one', async () => {
  const at = addDays(today(), -3)
  const [small, big] = await seedAt([
    { at, sets: [[BENCH, 20, 10]] },
    {
      at: at + 2 * 3_600_000,
      sets: [
        [BENCH, 60, 8],
        [BENCH, 60, 8],
        [SQUAT, 80, 5],
      ],
    },
  ])
  await open('#/progress')
  const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
  const cell = within(grid).getByRole('gridcell', { name: /4 sets, 2 workouts/ })
  fireEvent.click(cell)
  await waitFor(() => {
    expect(window.location.hash).toBe(`#/progress/session/${big ?? ''}`)
  })
  expect(big).not.toBe(small)
})

test('calendar: a tap on a rest day goes nowhere; a future day can’t be chosen', async () => {
  await seedAt([{ at: addDays(today(), -2), sets: [[BENCH, 60, 8]] }])
  await open('#/progress')
  const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
  window.location.hash = '#/progress'
  fireEvent.click(within(grid).getAllByRole('gridcell', { name: /rest day$/ })[0] as HTMLElement)
  const future = within(grid).queryAllByRole('gridcell', { name: /not yet$/ })
  for (const f of future) {
    expect(f.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(f)
  }
  await new Promise((r) => setTimeout(r, 50))
  expect(window.location.hash).toBe('#/progress')
})

test('calendar: a paused week reads as paused, not broken, and the summary says the streak is safe', async () => {
  const thisWeek = weekStart(today())
  const twoAgo = addDays(thisWeek, -14)
  await seedAt([
    { at: addDays(twoAgo, -7), sets: [[BENCH, 60, 8]] },
    { at: addDays(thisWeek, -7), sets: [[BENCH, 60, 8]] },
  ])
  await pauseWeek('sick', db, addDays(twoAgo, 2))
  await open('#/progress')
  const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
  const paused = within(grid).getAllByRole('gridcell', { name: /paused week/ })
  // The whole week, Monday to Sunday, and nothing else.
  expect(paused).toHaveLength(7)
  const monday = new Date(twoAgo)
  expect(paused[0]?.getAttribute('aria-label')).toMatch(
    new RegExp(
      `^Monday ${String(monday.getDate())} \\w+ ${String(monday.getFullYear())}, rest, paused week$`,
    ),
  )
  expect(screen.getByText('1 hafta pause · streak safe')).toBeTruthy()
  expect(grid.getAttribute('aria-describedby')).toBeTruthy()
})

test('calendar summary: dates in the year and the longest run of kept weeks', async () => {
  const thisWeek = weekStart(today())
  // Goal 3 (the fixture plan): three kept weeks in a row, ending last week.
  const sessions = [-3, -2, -1].flatMap((w) =>
    [0, 2, 4].map((d) => ({
      at: addDays(addDays(thisWeek, 7 * w), d) + 9 * 3_600_000,
      sets: [[BENCH, 60, 8] as Lift],
    })),
  )
  await seedAt(sessions)
  await open('#/progress')
  const count = await screen.findByText('9 dates.', {}, { timeout: 5000 })
  expect(count.parentElement?.textContent).toMatch(/^\d hafte, 9 dates\.$/)
  expect(screen.getByText('Is saal ka best: 3 hafte.')).toBeTruthy()
})

test('the streak is the calendar’s header line, not a card of its own', async () => {
  const thisWeek = weekStart(today())
  const sessions = [-3, -2, -1].flatMap((w) =>
    [0, 2, 4].map((d) => ({
      at: addDays(addDays(thisWeek, 7 * w), d) + 9 * 3_600_000,
      sets: [[BENCH, 60, 8] as Lift],
    })),
  )
  await seedAt(sessions)
  await open('#/progress')
  const line = await screen.findByRole('heading', { name: /^Streak:/ }, { timeout: 5000 })
  expect(line.textContent).toBe('Streak: 3 hafte · best 3 · is hafte 0/3')
  // It sits inside the Ishq Calendar, beside the year's best it can't contradict.
  const calendar = screen.getByRole('heading', { name: 'Ishq Calendar' }).closest('section')
  expect(calendar?.contains(line)).toBe(true)
  expect(screen.getAllByRole('heading', { name: /Streak/ })).toHaveLength(1)
})

test('streak line: gold from 6 weeks, like the badge; an ember at 0 with no "best"', async () => {
  const { StreakLine } = await import('../components/progress/Hero.tsx')
  const at = (current: number, best: number) => ({
    current,
    best,
    thisWeek: { done: 1, goal: 3, kept: false },
    brokeLastWeek: false,
    daysSinceLast: 1,
  })
  const tier = () => screen.getByRole('region', { name: /Streak/ }).getAttribute('data-tier')
  const view = render(<StreakLine streak={at(6, 9)} pausedThisWeek={false} />)
  expect(tier()).toBe('gold')
  view.rerender(<StreakLine streak={at(5, 9)} pausedThisWeek={false} />)
  expect(tier()).toBe('flame')
  view.rerender(<StreakLine streak={at(0, 0)} pausedThisWeek={false} />)
  expect(tier()).toBe('ember')
  expect(screen.queryByText(/best/)).toBeNull()
  expect(screen.getByText('2 aur dates is hafte, aur streak shuru.')).toBeTruthy()
})

// ---------- History by month ----------

test('history by month: the newest month is open, older months fold, each with its total', async () => {
  const now = today()
  const old = addDays(now, -45) // always another month
  await seedAt([
    { at: old, sets: [[SQUAT, 100, 5]] },
    {
      at: addDays(old, 1),
      sets: [
        [SQUAT, 100, 5],
        [BENCH, 60, 10],
      ],
    },
    { at: now, sets: [[BENCH, 50, 10]] },
  ])
  await open('#/progress')
  const diary = (await screen.findByRole('heading', { name: 'Dates ki diary' }, { timeout: 5000 }))
    .parentElement?.parentElement as HTMLElement
  const months = diary.querySelectorAll('details')
  expect(months).toHaveLength(2)
  const [newest, older] = [...months] as [HTMLDetailsElement, HTMLDetailsElement]
  const name = (t: number) =>
    new Date(t).toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3) +
    (new Date(t).getFullYear() === new Date(now).getFullYear()
      ? ''
      : ` ${String(new Date(t).getFullYear())}`)
  await waitFor(() => {
    expect(newest.querySelector('summary')?.textContent).toBe(`${name(now)}1 date · 500 kg`)
  })
  // 100×5 + 100×5 + 60×10
  expect(older.querySelector('summary')?.textContent).toBe(`${name(old)}2 dates · 1,600 kg`)
  expect(newest.open).toBe(true)
  expect(within(newest).getAllByRole('link')).toHaveLength(1)
  expect(older.open).toBe(false)
  expect(within(older).queryAllByRole('link')).toHaveLength(0) // folded months render no rows
  // Opening a month (a tap or Enter on its summary) shows its dates.
  older.open = true
  fireEvent(older, new Event('toggle'))
  await waitFor(() => {
    expect(within(older).getAllByRole('link')).toHaveLength(2)
  })
  expect(within(older).getAllByRole('link')[0]?.getAttribute('href')).toMatch(
    /^#\/progress\/session\//,
  )
})

// ---------- Records wall, lifetime totals ----------

test('records wall: top lifts by e1RM, each with how much stronger since the start', async () => {
  const base = addDays(today(), -30)
  await seedAt([
    {
      at: base,
      sets: [
        [SQUAT, 100, 5],
        [BENCH, 60, 5],
      ],
    },
    {
      at: addDays(base, 7),
      sets: [
        [SQUAT, 120, 5],
        [BENCH, 66, 5],
      ],
    },
  ])
  await open('#/progress')
  const links = (
    await screen.findAllByRole('link', { name: /stronger since you started/ }, { timeout: 5000 })
  ).map((a) => a.textContent)
  expect(links[0]).toMatch(/Barbell Back Squat/)
  expect(links[0]).toMatch(/140 kg/) // 120 × 5 → e1RM 140
  expect(links[0]).toMatch(/\+20% stronger since you started/)
  expect(links[1]).toMatch(/Barbell Bench Press.*\+10% stronger/)
  const squat = screen.getByRole('link', { name: /Barbell Back Squat/ })
  expect(squat.getAttribute('href')).toBe(`#/progress/exercise/${SQUAT}`)
})

test('records wall: compound lifts headline; a heavy isolation stack waits; dumbbells read /haath, heard per hand', async () => {
  await seedAt([
    {
      at: addDays(today(), -3),
      sets: [
        ['pallof-press', 100, 12], // a cable stack, isolation: never the headline
        ['reverse-pec-deck', 110, 8],
        [SQUAT, 80, 5],
        ['db-bench-press', 30, 8], // two 30 kg dumbbells
      ],
    },
  ])
  await open('#/progress')
  const tiles = await screen.findAllByRole(
    'link',
    { name: /since you started|Baseline/ },
    { timeout: 5000 },
  )
  const names = tiles.map((a) => a.textContent)
  expect(names[0]).toMatch(/Barbell Back Squat/)
  expect(names[1]).toMatch(/Dumbbell Bench Press/)
  expect(names[1]).toMatch(/kg\/haath per hand e1RM/) // shown "/haath", read "per hand"
  // Heard: the link's name leaves the shown mark out.
  expect(screen.getByRole('link', { name: /Dumbbell Bench Press.*kg ?per hand e1RM/ })).toBeTruthy()
  expect(names[2]).toMatch(/Reverse Pec Deck/)
  expect(names[3]).toMatch(/Pallof Press/)
  cleanup()
  await open('#/progress/exercise/db-bench-press')
  // The strength curve's headline: "kg/haath" shown, "kg per hand" read (the scrubber's own
  // words are checked in StrengthChart.test.tsx).
  const shown = await screen.findAllByText('kg/haath', {}, { timeout: 5000 })
  expect(shown.length).toBeGreaterThan(0)
  for (const el of shown) expect(el.getAttribute('aria-hidden')).toBe('true')
  expect(screen.getAllByText('kg per hand').length).toBe(shown.length)
})

test('imperial: the wall and the strength curve say the same "% stronger", from unrounded kg', async () => {
  // 60 → 67.5 kg is +12.5%, so +13%. Rounded to lb first (132.3 → 148.8) it would read +12%.
  await seed([[[60, 1]], [[67.5, 1]]])
  await db.settings.update('me', { units: 'imperial' })
  await open('#/progress')
  const link = await screen.findByRole(
    'link',
    { name: /Barbell Bench Press.*stronger since you started/ },
    { timeout: 5000 },
  )
  expect(link.textContent).toMatch(/\+13% stronger/)
  cleanup()
  await open(`#/progress/exercise/${BENCH}`)
  await screen.findByRole('slider', {}, { timeout: 5000 })
  expect(screen.getByText(/stronger/).textContent).toBe('+13% stronger since you started')
})

test('a tie for the record (90 × 10 and 100 × 6, both 120 kg e1RM): both screens name the heavier set', async () => {
  const [id] = await seedAt([
    {
      at: addDays(today(), -3),
      sets: [
        [BENCH, 100, 6],
        [BENCH, 90, 10],
      ],
    },
  ])
  // Logged 90 × 10 first: the curve reads sets in logged order, the wall in id order.
  await db.sets.update(`${id ?? ''}-0`, { order: 1 })
  await db.sets.update(`${id ?? ''}-1`, { order: 0 })
  await open('#/progress')
  const link = await screen.findByRole('link', { name: /Barbell Bench Press/ }, { timeout: 5000 })
  expect(link.textContent).toMatch(/100 × 6 se/)
  cleanup()
  await open(`#/progress/exercise/${BENCH}`)
  expect((await screen.findByText(/^Best on/, {}, { timeout: 5000 })).textContent).toMatch(
    /from 100 × 6/,
  )
})

test('a brand-new user: an empty calendar, no records yet, zeros, and no broken streak', async () => {
  await saveProfileAndPlan(makeProfile())
  await open('#/progress')
  expect(await screen.findByText('Calendar khaali hai.', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.getByText('Pehli date ka intezaar hai.')).toBeTruthy()
  expect(screen.getByText('Abhi koi history nahi')).toBeTruthy()
  expect(screen.getByText('Pehli date ke baad yahan ginti shuru hogi.')).toBeTruthy()
  expect(screen.queryByText(/Best/)).toBeNull()
  expect(screen.getByText(/3 aur dates is hafte, aur streak shuru\./)).toBeTruthy()
  expect(screen.queryByRole('link', { name: /stronger/ })).toBeNull()
})

test('a brand-new user: the body-weight card says "not logged yet" in Hinglish', async () => {
  await saveProfileAndPlan(makeProfile())
  await open('#/progress')
  expect(await screen.findByText('Body weight', {}, { timeout: 5000 })).toBeTruthy()
  expect(screen.getByText('Abhi tak nahi likha')).toBeTruthy()
  expect(screen.getByText('Optional. Number tumhara, marzi tumhari.')).toBeTruthy()
  expect(screen.queryByText('Not logged yet')).toBeNull()
})

test('lifetime totals: dates, kg lifted (Indian style) and hours, all from the workout summaries', async () => {
  const base = addDays(today(), -10)
  try {
    await seedAt([
      {
        at: base,
        sets: [
          [SQUAT, 100, 5],
          [SQUAT, 100, 5],
        ],
      },
      { at: addDays(base, 2), sets: [[BENCH, 60, 10]] },
    ])
    await db.settings.update('me', { motion: 'reduced' })
    await open('#/progress')
    const hero = (await screen.findByRole('heading', { name: 'Lifetime ishq' }, { timeout: 5000 }))
      .parentElement as HTMLElement
    // 100×5×2 + 60×10 = 1,600 kg; 2 workouts of an hour each.
    await waitFor(() => {
      expect(within(hero).getAllByText('1,600').length).toBe(2) // shown and for screen readers
    })
    expect(within(hero).getAllByText('2').length).toBeGreaterThan(0)
    expect(within(hero).getByText('Dates')).toBeTruthy()
  } finally {
    delete document.documentElement.dataset.motion
  }
})

test('count-up: first view counts from zero, a second view sits still, reduced motion never counts', async () => {
  const { CountUp } = await import('../components/progress/CountUp.tsx')
  const fmt = (n: number) => String(Math.round(n))
  const view = render(<CountUp id="t" value={500} format={fmt} />)
  const shown = () => view.container.querySelector('[aria-hidden="true"]')?.textContent
  expect(shown()).toBe('0')
  expect(screen.getByText('500')).toBeTruthy() // the screen-reader copy is final at once
  await waitFor(
    () => {
      expect(shown()).toBe('500')
    },
    { timeout: 3000 },
  )
  await new Promise((r) => setTimeout(r, 300)) // the last frames (rounding shows 500 a bit early)
  view.unmount()
  const again = render(<CountUp id="t" value={500} format={fmt} />)
  expect(again.container.querySelector('[aria-hidden="true"]')?.textContent).toBe('500')
  again.unmount()
  document.documentElement.dataset.motion = 'reduced'
  try {
    const calm = render(<CountUp id="u" value={42} format={fmt} />)
    expect(calm.container.querySelector('[aria-hidden="true"]')?.textContent).toBe('42')
  } finally {
    delete document.documentElement.dataset.motion
  }
})

// ---------- Strength curve ----------

test('strength curve: a slider over sessions, arrows step through them, records are named', async () => {
  await seed([[[60, 5]], [[65, 5]], [[62.5, 5]], [[70, 5]]])
  await open(`#/progress/exercise/${BENCH}`)
  const slider = await screen.findByRole('slider', {}, { timeout: 5000 })
  expect(slider.getAttribute('aria-valuenow')).toBe('4')
  expect(slider.getAttribute('aria-valuetext')).toMatch(/: 81\.7 kg, naya record$/) // 70 × 5
  act(() => {
    slider.focus()
  })
  fireEvent.keyDown(slider, { key: 'ArrowLeft' })
  expect(slider.getAttribute('aria-valuenow')).toBe('3')
  expect(slider.getAttribute('aria-valuetext')).toMatch(/: 72\.9 kg$/) // 62.5 × 5, not a record
  fireEvent.keyDown(slider, { key: 'Home' })
  expect(slider.getAttribute('aria-valuetext')).toMatch(/1 Oct 2026: 70 kg$/) // baseline, no record
  fireEvent.keyDown(slider, { key: 'End' })
  fireEvent.keyDown(slider, { key: 'ArrowRight' })
  expect(slider.getAttribute('aria-valuenow')).toBe('4')
  expect(screen.getByText(/stronger/).textContent).toBe('+17% stronger since you started') // 70 → 81.7
})

test('strength curve: range chips appear only when the history is long enough to cut', async () => {
  const now = today()
  await seedAt(
    [-400, -200, -100, -40, -10].map((d, i) => ({
      at: addDays(now, d),
      sets: [[BENCH, 60 + i * 2.5, 5] as Lift],
    })),
  )
  await open(`#/progress/exercise/${BENCH}`)
  const group = await screen.findByRole('radiogroup', { name: 'Chart range' }, { timeout: 5000 })
  const names = within(group)
    .getAllByRole('radio')
    .map((r) => r.textContent)
  expect(names).toEqual(['3M3 months', '6M6 months', '1Y1 year', 'AllAll time'])
  const slider = screen.getByRole('slider')
  expect(slider.getAttribute('aria-valuemax')).toBe('5')
  fireEvent.click(within(group).getByRole('radio', { name: '3 months' }))
  expect(slider.getAttribute('aria-valuemax')).toBe('2')
  fireEvent.click(within(group).getByRole('radio', { name: '1 year' }))
  expect(slider.getAttribute('aria-valuemax')).toBe('4')
})

test('strength curve: a short history has no range chips', async () => {
  await seed([[[60, 5]], [[65, 5]]])
  await open(`#/progress/exercise/${BENCH}`)
  await screen.findByRole('slider', {}, { timeout: 5000 })
  expect(screen.queryByRole('radiogroup', { name: 'Chart range' })).toBeNull()
})

test('strength curve: it draws itself on, but not with reduced motion', async () => {
  await seed([[[60, 5]], [[65, 5]]])
  await open(`#/progress/exercise/${BENCH}`)
  const slider = await screen.findByRole('slider', {}, { timeout: 5000 })
  expect(slider.querySelector('svg')?.getAttribute('data-animate')).toBe('true')
  cleanup()
  await db.settings.update('me', { motion: 'reduced' })
  try {
    await open(`#/progress/exercise/${BENCH}`)
    const calm = await screen.findByRole('slider', {}, { timeout: 5000 })
    await waitFor(() => {
      expect(calm.querySelector('svg')?.getAttribute('data-animate')).toBeNull()
    })
  } finally {
    delete document.documentElement.dataset.motion
  }
})

test('lifetime card: same shape while the logs load, then the totals; bodyweight counts reps', async () => {
  const { LifetimeCard } = await import('../components/progress/Hero.tsx')
  document.documentElement.dataset.motion = 'reduced'
  try {
    const view = render(<LifetimeCard lifetime={null} fresh={false} units="metric" />)
    const card = screen.getByRole('region', { name: 'Lifetime ishq' })
    expect(card.getAttribute('aria-busy')).toBe('true')
    expect(within(card).queryByText(/\d/)).toBeNull()
    view.rerender(
      <LifetimeCard
        lifetime={{ workouts: 3, kg: 0, reps: 412, ms: 2 * 3_600_000 }}
        fresh={false}
        units="metric"
      />,
    )
    expect(card.getAttribute('aria-busy')).toBeNull()
    expect(within(card).getByText('reps')).toBeTruthy()
    expect(within(card).getAllByText('412')).toHaveLength(2) // shown, and for screen readers
    view.rerender(
      <LifetimeCard
        lifetime={{ workouts: 3, kg: 1_000, reps: 10, ms: 0 }}
        fresh={false}
        units="imperial"
      />,
    )
    expect(within(card).getByText('lb')).toBeTruthy()
    expect(within(card).getAllByText('2,204')).toHaveLength(2) // 1,000 kg in lb, rounded down
  } finally {
    delete document.documentElement.dataset.motion
  }
})

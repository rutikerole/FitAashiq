import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from '../../../app/App.tsx'
import { ghostGuardActive } from '../../../platform/ghostGuard.ts'
import { AppContext } from '../../../app/context.ts'
import { db, DEFAULT_SETTINGS } from '../../../db/db.ts'
import { deleteAllData, getActivePlan, getProfile } from '../../../db/repo.ts'
import { ToastProvider } from '../../../ui/components/Toast.tsx'
import { Onboarding } from './Onboarding.tsx'

function renderOnboarding() {
  return render(
    <AppContext
      value={{
        loaded: true,
        profile: undefined,
        settings: DEFAULT_SETTINGS,
        plan: undefined,
        active: undefined,
      }}
    >
      <ToastProvider>
        <Onboarding />
      </ToastProvider>
    </AppContext>,
  )
}

describe('Onboarding', () => {
  beforeEach(async () => {
    await deleteAllData(db)
  })

  test('a full run creates a profile and an evidence-based plan, storing only health flags', async () => {
    const user = userEvent.setup()
    renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    const next = () => screen.getByRole('button', { name: 'Aage chalo' })
    await user.type(screen.getByRole('textbox', { name: 'Nickname' }), 'Rutu')
    await user.click(next())
    await user.click(screen.getByRole('button', { name: 'Increase Age' }))
    await user.click(next())
    // Single-choice steps advance by themselves (one tap per answer).
    await user.click(screen.getByRole('radio', { name: 'Female' }))
    await screen.findByRole('heading', { name: 'Height aur weight' })
    await user.click(screen.getByRole('button', { name: 'Aage chalo' }))
    await user.click(await screen.findByRole('radio', { name: /Steady relationship/ }))
    await screen.findByRole('heading', { name: 'Goal kya hai?' })
    await user.click(await screen.findByRole('radio', { name: /Get stronger/ }))
    await screen.findByRole('heading', { name: 'Hafte mein kitne din?' })
    await user.click(await screen.findByRole('radio', { name: '4 days' }))
    await screen.findByRole('heading', { name: 'Ek session kitna lamba?' })
    await user.click(await screen.findByRole('radio', { name: '75 min' }))
    await screen.findByRole('heading', { name: 'Kahan train karoge?' })
    await user.click(await screen.findByRole('radio', { name: /Home, with dumbbells/ }))
    await user.click(screen.getByRole('button', { name: 'Pull-up bar' }))
    await user.click(next())
    await user.click(screen.getByRole('radio', { name: 'Haan, hai' }))
    expect(next()).toHaveProperty('disabled', true) // must say where
    await user.click(screen.getByRole('button', { name: 'Knee' }))
    await user.click(next())
    // Health: one "yes" → conservative plan
    await user.click(screen.getByRole('switch', { name: /Regular medicine/ }))
    expect(screen.getByText(/please speak to a doctor/i)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Mera plan banao' }))

    await waitFor(async () => {
      expect(await getProfile()).toBeDefined()
    })
    const profile = await getProfile()
    expect(profile).toMatchObject({
      nickname: 'Rutu',
      age: 26,
      sex: 'female',
      experience: 'intermediate',
      goal: 'strength',
      daysPerWeek: 4,
      sessionMinutes: 75,
      equipment: 'home',
      injuries: ['knee'],
    })
    expect(profile?.extras).toEqual(expect.arrayContaining(['bench', 'pullup_bar']))
    expect(profile?.health).toMatchObject({
      clearanceAdvised: true,
      locked: false,
      pregnant: false,
    })
    expect(Object.keys(profile?.health ?? {})).not.toContain('answers') // flags only, never answers
    const plan = await getActivePlan()
    expect(plan?.split).toBe('upper_lower')
    expect(plan?.modes.conservative).toBe(true)
  })

  test('under-13s cannot continue and nothing is stored', async () => {
    const user = userEvent.setup()
    renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    await user.click(screen.getByRole('button', { name: 'Aage chalo' }))
    for (let i = 0; i < 13; i++)
      await user.click(screen.getByRole('button', { name: 'Decrease Age' }))
    expect(screen.getByText('FitAashiq is for ages 13 and up.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Aage chalo' })).toBeNull()
    expect(await db.profile.count()).toBe(0)
  })

  test('Enter in the nickname field moves to the next step', async () => {
    const user = userEvent.setup()
    renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    const name = await screen.findByRole('textbox', { name: 'Nickname' })
    await user.type(name, 'Rutu{Enter}')
    expect(await screen.findByRole('heading', { name: 'Umar kitni hai?' })).toBeTruthy()
  })

  test('Enter that confirms an IME composition (Hindi keyboards) does not move on', async () => {
    const user = userEvent.setup()
    renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    const name = await screen.findByRole('textbox', { name: 'Nickname' })
    fireEvent.keyDown(name, { key: 'Enter', isComposing: true })
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByRole('heading', { name: 'Umar kitni hai?' })).toBeNull()
  })

  test('the heart mark fills by step / 11 and beats once per step forward, not back', async () => {
    const user = userEvent.setup()
    const { container } = renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    const mark = () => container.querySelector<HTMLElement>('[data-fill]')
    expect(mark()?.getAttribute('aria-hidden')).toBe('true') // the progress bar says it in words
    expect(mark()?.dataset.fill).toBe((1 / 11).toFixed(3))
    const first = mark()?.dataset.beat
    expect(first).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Aage chalo' }))
    await screen.findByRole('heading', { name: 'Umar kitni hai?' })
    expect(mark()?.dataset.fill).toBe((2 / 11).toFixed(3))
    // A new beat: the attribute flips, which restarts the one-shot lub-dub.
    expect(mark()?.dataset.beat).not.toBe(first)
    const second = mark()?.dataset.beat
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByRole('heading', { name: 'Tumhe kya bulayein?' })
    expect(mark()?.dataset.fill).toBe((1 / 11).toFixed(3))
    expect(mark()?.dataset.beat).toBe(second) // Back drains the heart, without a beat
  })

  test('the heart mark fills by area, like the Rishta heart: step 1 of 11 is a visible pool', async () => {
    const user = userEvent.setup()
    const { container } = renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    // How far up its box the liquid stands, read from what is drawn.
    const standing = () => {
      const el = container.querySelector<HTMLElement>('[data-fill] [style*="scaleY"]')
      return Number(/scaleY\(([\d.]+)\)/.exec(el?.style.transform ?? '')?.[1])
    }
    // 1/11 of the area: the narrow tip fills about a quarter of the way up, not 1/11 of it.
    const level = standing()
    expect(level).toBeGreaterThan(0.22)
    expect(level).toBeLessThan(0.26)
    // Step 2 of 11 rises from there, still short of full.
    await user.click(screen.getByRole('button', { name: 'Aage chalo' }))
    await screen.findByRole('heading', { name: 'Umar kitni hai?' })
    const next = standing()
    expect(next).toBeGreaterThan(level)
    expect(next).toBeLessThan(1)
  })

  test('the health step speaks Hinglish, and every screening item is word for word', async () => {
    const user = userEvent.setup()
    renderOnboarding()
    await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
    const next = () => screen.getByRole('button', { name: 'Aage chalo' })
    await user.click(next())
    await user.click(next())
    await user.click(screen.getByRole('radio', { name: 'Prefer not to say' }))
    await screen.findByRole('heading', { name: 'Height aur weight' })
    await user.click(next())
    await user.click(await screen.findByRole('radio', { name: /Naya pyaar/ }))
    await user.click(await screen.findByRole('radio', { name: /Build muscle/ }))
    await user.click(await screen.findByRole('radio', { name: '3 days' }))
    await user.click(await screen.findByRole('radio', { name: '60 min' }))
    await user.click(await screen.findByRole('radio', { name: /Full gym/ }))
    await user.click(await screen.findByRole('radio', { name: 'Nahi, sab theek' }))
    expect(await screen.findByRole('heading', { name: 'Sehat pehle' })).toBeTruthy()
    expect(screen.getByText('Jo lagu ho, tick karo. Sirf result save hota hai.')).toBeTruthy()
    const items = screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label') ?? '')
    expect(items.length).toBe(10)
    for (const text of [
      'A heart condition, or high blood pressure a doctor treats or monitors',
      'Chest pain, pressure or tightness recently — when active or even at rest',
      'Fainted, blacked out, or nearly fell from dizziness in the past year',
      'Unusually breathless with light effort, or waking up short of breath',
      'Another long-term condition a doctor manages (diabetes, kidney, lung, epilepsy, cancer care…)',
      'Regular medicine prescribed by a doctor',
      'A joint, back or muscle problem that heavier exercise might aggravate',
      'A doctor or physio told you to avoid certain movements or train only supervised',
      'Pregnant, or gave birth in the last 12 weeks',
      'Unwell right now (fever, infection) or recovering from surgery',
    ])
      expect(screen.getByRole('switch', { name: text })).toBeTruthy()
    expect(screen.getByRole('button', { name: /None of these apply to me/ })).toBeTruthy()
  })
})

test('the first screen of a launch takes the first tap (no ghost window on mount)', async () => {
  // The guard's window is module state: start far past any window an earlier test opened.
  let t = 5e9
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => t)
  try {
    window.location.hash = ''
    render(<App />)
    await screen.findByRole('button', { name: 'Chalo, shuru karein' }, { timeout: 5000 })
    expect(ghostGuardActive()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Chalo, shuru karein' }), { detail: 1 })
    await screen.findByRole('textbox', { name: 'Nickname' })
    t += 10 // ...but the step it opened is guarded
    expect(ghostGuardActive()).toBe(true)
  } finally {
    clock.mockRestore()
  }
})

test('the nickname field shows exactly what will be saved (normalised, cut between letters)', async () => {
  renderOnboarding()
  fireEvent.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nickname' })
  fireEvent.change(input, { target: { value: 'Aawara Aashiq ka pyaara dost क़' } })
  expect(input.value).toBe('Aawara Aashiq ka pyaara dost ') // क़ no longer fits: left out whole
  fireEvent.change(input, { target: { value: 'क़'.repeat(30) } })
  expect(input.value).toBe('क़'.repeat(15))
})

test('feeling unwell alone is told to rest, not promised a light plan or a doctor switch', async () => {
  await deleteAllData(db)
  const user = userEvent.setup()
  renderOnboarding()
  await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const next = () => screen.getByRole('button', { name: 'Aage chalo' })
  await user.click(next())
  await user.click(next())
  await user.click(screen.getByRole('radio', { name: 'Female' }))
  await screen.findByRole('heading', { name: 'Height aur weight' })
  await user.click(next())
  await user.click(await screen.findByRole('radio', { name: /Steady relationship/ }))
  await user.click(await screen.findByRole('radio', { name: /Get stronger/ }))
  await user.click(await screen.findByRole('radio', { name: '4 days' }))
  await user.click(await screen.findByRole('radio', { name: '75 min' }))
  await user.click(await screen.findByRole('radio', { name: /Full gym/ }))
  await user.click(await screen.findByRole('radio', { name: 'Haan, hai' }))
  await user.click(screen.getByRole('button', { name: 'Knee' }))
  await user.click(next())
  await user.click(screen.getByRole('switch', { name: /Unwell right now/ }))
  expect(screen.getByText(/Rest now; your plan will be waiting/)).toBeTruthy()
  expect(screen.queryByText(/no hard sets/)).toBeNull()
  expect(screen.queryByRole('switch', { name: /A doctor has cleared me/ })).toBeNull()
  // With a reason for a doctor too, the clearance path is back.
  await user.click(screen.getByRole('switch', { name: /Regular medicine/ }))
  expect(screen.getByRole('switch', { name: /A doctor has cleared me/ })).toBeTruthy()
})

test('the first plan replacing onboarding is a new screen under the finger: it is guarded', async () => {
  await deleteAllData(db)
  let t = 7e9 // the guard window is module state: start far past earlier tests
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => t)
  try {
    window.location.hash = ''
    render(<App />)
    await screen.findByRole('button', { name: 'Chalo, shuru karein' }, { timeout: 5000 })
    t += 1000
    expect(ghostGuardActive()).toBe(false)
    const { saveProfileAndPlan } = await import('../../../db/repo.ts')
    const { makeProfile } = await import('../../../core/test/fixtures.ts')
    await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' })) // what finish() commits
    await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
    t += 10
    expect(ghostGuardActive()).toBe(true)
  } finally {
    clock.mockRestore()
  }
})

test('a units save that fails after the plan saved says exactly that, and carries on', async () => {
  await deleteAllData(db)
  const repo = await import('../../../db/repo.ts')
  const spy = vi
    .spyOn(repo, 'updateSettings')
    .mockRejectedValueOnce(new Error('QuotaExceededError'))
  const user = userEvent.setup()
  renderOnboarding()
  await user.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const next = () => screen.getByRole('button', { name: 'Aage chalo' })
  await user.click(next())
  await user.click(next())
  await user.click(screen.getByRole('radio', { name: 'Female' }))
  await screen.findByRole('heading', { name: 'Height aur weight' })
  await user.click(next())
  await user.click(await screen.findByRole('radio', { name: /Steady relationship/ }))
  await user.click(await screen.findByRole('radio', { name: /Get stronger/ }))
  await user.click(await screen.findByRole('radio', { name: '4 days' }))
  await user.click(await screen.findByRole('radio', { name: '75 min' }))
  await user.click(await screen.findByRole('radio', { name: /Full gym/ }))
  await user.click(await screen.findByRole('radio', { name: 'Nahi, sab theek' }))
  if (!screen.queryByRole('button', { name: 'None of these apply to me' })) await user.click(next())
  await user.click(await screen.findByRole('button', { name: 'None of these apply to me' }))
  await user.click(screen.getByRole('button', { name: 'Mera plan banao' }))
  await screen.findByText(/Plan saved, but the units could not be \(QuotaExceededError\)/)
  expect(await getActivePlan()).toBeDefined()
  spy.mockRestore()
})

test('typing in the middle of a full nickname keeps the text and the caret where they were', async () => {
  renderOnboarding()
  fireEvent.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nickname' })
  const full = 'abcdefghij'.repeat(3)
  fireEvent.change(input, { target: { value: full } })
  input.setSelectionRange(5, 5)
  fireEvent.change(input, {
    target: { value: `${full.slice(0, 5)}X${full.slice(5)}`, selectionStart: 6, selectionEnd: 6 },
  })
  expect(input.value).toBe(full) // refused in place, like maxLength: nothing dropped from the end
  expect(input.selectionStart).toBe(5)
})

test('text dropped into a full nickname never deletes what was already there', async () => {
  renderOnboarding()
  fireEvent.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nickname' })
  const full = 'abcdefghij'.repeat(3)
  fireEvent.change(input, { target: { value: full } })
  // A drop of "XYZ" at 3: the browser selects the dropped text (start 3, end 6).
  fireEvent.change(input, {
    target: { value: `abcXYZ${full.slice(3)}`, selectionStart: 3, selectionEnd: 6 },
  })
  expect(input.value).toBe(full)
})

test('plain typing never touches the caret, so the browser keeps whole-word undo', async () => {
  renderOnboarding()
  fireEvent.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nickname' })
  const moves = vi.spyOn(HTMLInputElement.prototype, 'setSelectionRange')
  for (const value of ['R', 'Ra', 'Rah', 'Rahul', 'Rahul bhai'])
    fireEvent.change(input, {
      target: { value, selectionStart: value.length, selectionEnd: value.length },
    })
  expect(moves).not.toHaveBeenCalled()
  moves.mockRestore()
})

test("an edit that needs no fitting (an undo restoring a word) keeps the browser's selection", async () => {
  renderOnboarding()
  fireEvent.click(await screen.findByRole('button', { name: 'Chalo, shuru karein' }))
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nickname' })
  fireEvent.change(input, { target: { value: 'Rahul bhai' } })
  const moves = vi.spyOn(HTMLInputElement.prototype, 'setSelectionRange')
  // Undo restores " ji" and the browser selects it.
  fireEvent.change(input, {
    target: { value: 'Rahul bhai ji', selectionStart: 10, selectionEnd: 13 },
  })
  expect(moves).not.toHaveBeenCalled()
  moves.mockRestore()
})

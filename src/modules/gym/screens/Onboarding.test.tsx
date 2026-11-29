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

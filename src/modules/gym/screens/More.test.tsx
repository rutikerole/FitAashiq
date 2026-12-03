import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

const downloads = vi.hoisted(() => ({ count: 0 }))
vi.mock('../../../platform/storage.ts', async (orig) => {
  const real = await orig<typeof import('../../../platform/storage.ts')>()
  return {
    ...real,
    downloadText: () => {
      downloads.count += 1
    },
  }
})

const { App } = await import('../../../app/App.tsx')
const { makeProfile } = await import('../../../core/test/fixtures.ts')
const { db } = await import('../../../db/db.ts')
const { deleteAllData, saveProfileAndPlan } = await import('../../../db/repo.ts')

beforeEach(async () => {
  await deleteAllData(db)
  downloads.count = 0
  window.location.hash = '#/more'
})

test('a double tap on Export saves one backup file, even if the first export already finished', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  const exportButton = await screen.findByRole('button', { name: /Export/ }, { timeout: 5000 })
  fireEvent.click(exportButton)
  await waitFor(() => {
    expect(downloads.count).toBe(1) // the first export has finished
  })
  fireEvent.click(exportButton) // the second touch of the double tap, after it
  await new Promise((r) => setTimeout(r, 300))
  expect(downloads.count).toBe(1)
})

test('a failed backup check can be retried at once (the repeat guard arms only on success)', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const backup = await import('../../../db/backup.ts')
  const spy = vi
    .spyOn(backup, 'exportChecked')
    .mockResolvedValueOnce({ ok: false, issues: ['simulated'] })
  render(<App />)
  const exportButton = await screen.findByRole('button', { name: /Export/ }, { timeout: 5000 })
  fireEvent.click(exportButton)
  await screen.findByText(/Backup check failed/, {}, { timeout: 5000 })
  fireEvent.click(exportButton) // retry straight away
  await waitFor(() => {
    expect(downloads.count).toBe(1)
  })
  spy.mockRestore()
})

test('an export whose checker cannot load says so, and can be retried', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const backup = await import('../../../db/backup.ts')
  const spy = vi
    .spyOn(backup, 'exportChecked')
    .mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'))
  render(<App />)
  const exportButton = await screen.findByRole('button', { name: /Export/ }, { timeout: 5000 })
  fireEvent.click(exportButton)
  await screen.findByText(/Backup nahi bana/, {}, { timeout: 5000 })
  fireEvent.click(exportButton)
  await waitFor(() => {
    expect(downloads.count).toBe(1)
  })
  spy.mockRestore()
})

test('a workout that fails to start says so, and Start works again', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const repo = await import('../../../db/repo.ts')
  const spy = vi
    .spyOn(repo, 'startSession')
    .mockRejectedValueOnce(new Error('The plan changed while the workout was starting'))
  window.location.hash = '#/'
  render(<App />)
  const start = await screen.findByRole('button', { name: 'Workout shuru karo' }, { timeout: 5000 })
  fireEvent.click(start)
  await screen.findByText(/Workout shuru nahi hua/, {}, { timeout: 5000 })
  expect((start as HTMLButtonElement).disabled).toBe(false)
  spy.mockRestore()
})

test('an import that fails to run says so, changes nothing, and frees the buttons', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  const backup = await import('../../../db/backup.ts')
  const spy = vi
    .spyOn(backup, 'importBackup')
    .mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'))
  render(<App />)
  const input = await screen.findByLabelText(
    'Choose a FitAashiq backup file',
    {},
    { timeout: 5000 },
  )
  const file = new File(['{"app":"fitaashiq"}'], 'b.json', { type: 'application/json' })
  fireEvent.change(input, { target: { files: [file] } })
  fireEvent.click(await screen.findByRole('button', { name: 'Replace my data' }, { timeout: 5000 }))
  await screen.findByText(/Import nahi hua/, {}, { timeout: 5000 })
  expect(screen.queryByRole('button', { name: 'Replace my data' })).toBeNull()
  expect(await db.profile.count()).toBe(1)
  spy.mockRestore()
})

test('a backup file that cannot be read says so and changes nothing', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  const input = await screen.findByLabelText(
    'Choose a FitAashiq backup file',
    {},
    { timeout: 5000 },
  )
  const file = new File(['{}'], 'b.json', { type: 'application/json' })
  Object.defineProperty(file, 'text', {
    value: () => Promise.reject(new Error('NotReadableError')),
  })
  fireEvent.change(input, { target: { files: [file] } })
  await screen.findByText(/That file could not be read \(NotReadableError\)/, {}, { timeout: 5000 })
  expect(screen.queryByRole('button', { name: 'Replace my data' })).toBeNull()
})

test('a double tap on "A doctor has cleared me" rebuilds the plan once', async () => {
  const base = makeProfile({ nickname: 'Rutu' })
  await saveProfileAndPlan({ ...base, health: { ...base.health, clearanceAdvised: true } })
  const repo = await import('../../../db/repo.ts')
  const spy = vi.spyOn(repo, 'rebuildPlan')
  render(<App />)
  const cleared = await screen.findByRole(
    'button',
    { name: 'A doctor has cleared me to exercise' },
    { timeout: 5000 },
  )
  fireEvent.click(cleared)
  fireEvent.click(cleared)
  await screen.findByText(/Plan updated to normal intensity/, {}, { timeout: 5000 })
  expect(spy).toHaveBeenCalledTimes(1)
  spy.mockRestore()
})

test('Savage mode shows as paused while health keeps the plan gentle, never "on" for nothing', async () => {
  const base = makeProfile({ nickname: 'Rutu' })
  await saveProfileAndPlan({ ...base, health: { ...base.health, pregnant: true, clearedAt: 1 } })
  await db.settings.update('me', { savage: true })
  render(<App />)
  const toggle = await screen.findByRole('switch', { name: /Savage mode/ }, { timeout: 5000 })
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  expect((toggle as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/Paused while your health answers keep the plan gentle/)).toBeTruthy()
})

test('clearing a light start folds its card away: the control that moves up is guarded', async () => {
  const base = makeProfile({ nickname: 'Rutu' })
  await saveProfileAndPlan({ ...base, health: { ...base.health, clearanceAdvised: true } })
  render(<App />)
  const cleared = await screen.findByRole(
    'button',
    { name: 'A doctor has cleared me to exercise' },
    { timeout: 5000 },
  )
  await new Promise((r) => setTimeout(r, 400)) // past any earlier window
  fireEvent.click(cleared)
  await screen.findByText(/Plan updated to normal intensity/, {}, { timeout: 5000 })
  expect(document.documentElement.hasAttribute('data-ghost')).toBe(true)
})

test('About links every shipped licence, each in a new tab (an installed app has no back button)', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  for (const [name, file] of [
    [/licences and notices/, 'third-party-notices.txt'],
    [/Bricolage Grotesque/, 'OFL-BricolageGrotesque.txt'],
    [/Instrument Serif/, 'OFL-InstrumentSerif.txt'],
  ] as const) {
    const link = await screen.findByRole('link', { name }, { timeout: 5000 })
    expect(link.getAttribute('href')).toMatch(new RegExp(`licenses/${file}$`))
    expect(link.getAttribute('target')).toBe('_blank')
  }
})

test('About names the version this is, read from package.json alone (v2 said "v1", pass 78)', async () => {
  const { version } = (await import('../../../../package.json')).default
  expect(version.startsWith('2.')).toBe(true)
  await saveProfileAndPlan(makeProfile())
  render(<App />)
  expect(await screen.findByText(new RegExp(`^FitAashiq v${version} · made by`))).toBeTruthy()
  expect(screen.queryByText(/FitAashiq v1\b/)).toBeNull()
})

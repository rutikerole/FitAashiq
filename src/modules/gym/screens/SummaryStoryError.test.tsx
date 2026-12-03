// A story card that fails for a reason other than missing code says so kindly, with the reason,
// and offers another try: only a missing chunk takes the reload path (staleStory.test.tsx).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../../../app/useCopy.ts', async (original) => ({
  ...(await original<typeof import('../../../app/useCopy.ts')>()),
  // No line ready yet, and picking one fails.
  useCopyLines: () => null,
  useCopyPicker: () => () => Promise.reject(new Error('copy bank band hai')),
}))

const pwa = await import('../../../platform/pwaStore.ts')
const { App } = await import('../../../app/App.tsx')
const { makeProfile } = await import('../../../core/test/fixtures.ts')
const { db } = await import('../../../db/db.ts')
const { deleteAllData, finishSession, logSet, saveProfileAndPlan, startSession } =
  await import('../../../db/repo.ts')

beforeEach(async () => {
  await deleteAllData(db)
  sessionStorage.clear()
})

test('a genuine failure keeps its friendly message and reloads nothing', async () => {
  const reload = vi.spyOn(pwa, 'reloadPage').mockImplementation(() => undefined)
  const profile = makeProfile({ nickname: 'Rutu' })
  const plan = await saveProfileAndPlan(profile)
  await db.settings.update('me', { motion: 'reduced' })
  const s = await startSession({ plan, profile, units: 'metric' })
  const item = s.items[0]
  if (!item) throw new Error('empty session')
  await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work')
  await finishSession(s.id)
  window.location.hash = `#/progress/session/${s.id}`
  render(<App />)
  fireEvent.click(
    await screen.findByRole('button', { name: 'Story share karo' }, { timeout: 20_000 }),
  )
  expect(
    await screen.findByText('Story card nahi khula (copy bank band hai). Dobara try karo.'),
  ).toBeTruthy()
  expect(reload).not.toHaveBeenCalled()
  reload.mockRestore()
})

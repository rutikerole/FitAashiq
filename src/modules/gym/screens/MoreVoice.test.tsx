// The voice-coach switch in More (ADR-028).
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { App } from '../../../app/App.tsx'
import { makeProfile } from '../../../core/test/fixtures.ts'
import { db } from '../../../db/db.ts'
import { deleteAllData, getSettings, saveProfileAndPlan } from '../../../db/repo.ts'
import { fakeVoice, installSpeech, removeSpeech } from '../../../test/fakeSpeech.ts'

beforeEach(async () => {
  await deleteAllData(db)
  window.location.hash = '#/more'
})
afterEach(() => {
  removeSpeech()
})

test('where the browser cannot speak, there is no voice-coach switch', async () => {
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  await screen.findByRole('switch', { name: /Rest-timer chime/ }, { timeout: 5000 })
  expect(screen.queryByRole('switch', { name: /Voice coach/ })).toBeNull()
})

test('the switch is off by default, saves the setting and says a sample line', async () => {
  const speech = installSpeech([fakeVoice('en-IN')])
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  const voice = await screen.findByRole('switch', { name: /Voice coach/ }, { timeout: 5000 })
  expect(voice.getAttribute('aria-checked')).toBe('false')
  fireEvent.click(voice)
  await waitFor(async () => {
    expect((await getSettings()).voice).toBe(true)
  })
  expect(speech.said.map((s) => s.text)).toEqual(['Voice coach on. Chalo Rutu!'])
  // The chime is a separate setting.
  expect((await getSettings()).sound).toBe(false)
  await waitFor(() => {
    expect(voice.getAttribute('aria-checked')).toBe('true')
  })
  fireEvent.click(voice)
  await waitFor(async () => {
    expect((await getSettings()).voice).toBe(false)
  })
  expect(speech.said).toHaveLength(1) // nothing is said when it is switched off
})

test('with only cloud voices the switch is off and says why', async () => {
  installSpeech([fakeVoice('en-IN', false)])
  await saveProfileAndPlan(makeProfile({ nickname: 'Rutu' }))
  render(<App />)
  const voice = await screen.findByRole('switch', { name: /Voice coach/ }, { timeout: 5000 })
  expect(voice.getAttribute('aria-checked')).toBe('false')
  expect(voice.hasAttribute('disabled') || voice.getAttribute('aria-disabled') === 'true').toBe(
    true,
  )
  expect(screen.getByText(/offline awaaz nahi mili/)).toBeTruthy()
})

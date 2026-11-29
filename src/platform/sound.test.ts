import { expect, test, vi } from 'vitest'

test('a workout resumed, or sound switched on mid-session, still chimes after the next tap', async () => {
  const oscillators = vi.fn()
  const resumes = vi.fn()
  class FakeCtx {
    state = 'suspended' // as after a reload, or iOS backgrounding the app
    currentTime = 0
    destination = {}
    resume() {
      resumes()
      this.state = 'running'
      return Promise.resolve()
    }
    createOscillator() {
      oscillators()
      return {
        type: '',
        frequency: { value: 0 },
        connect: () => ({ connect: () => undefined }),
        start: () => undefined,
        stop: () => undefined,
      }
    }
    createGain() {
      return {
        gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
        connect: (x: unknown) => x,
      }
    }
  }
  vi.stubGlobal('AudioContext', FakeCtx)
  const sound = await import('./sound.ts')
  const doc = document.implementation.createHTMLDocument('x')
  sound.installAudioUnlock(doc)
  sound.setSoundEnabled(false)
  doc.dispatchEvent(new Event('pointerdown')) // Start tapped with sound off: nothing to unlock
  sound.setSoundEnabled(true) // switched on in More, mid-session
  doc.dispatchEvent(new Event('pointerdown')) // any later tap (Set done, a stepper)
  expect(resumes).toHaveBeenCalledTimes(1)
  sound.chime()
  expect(oscillators).toHaveBeenCalledTimes(2) // the two notes
  vi.unstubAllGlobals()
})

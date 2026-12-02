import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  canSpeak,
  coachVoice,
  primeSpeech,
  resetSpeechPrime,
  speak,
  useVoiceState,
} from './speech.ts'

interface FakeVoice {
  lang: string
  name: string
  localService: boolean
  default: boolean
  voiceURI: string
}

/** A minimal Web Speech API: records what was said, with a settable voice list. */
function installSpeech(voices: FakeVoice[]) {
  const target = new EventTarget()
  const said: { text: string; voice: unknown; lang: string }[] = []
  const synth = Object.assign(target, {
    getVoices: () => voices,
    speak: vi.fn((u: { text: string; voice: unknown; lang: string }) => {
      said.push({ text: u.text, voice: u.voice, lang: u.lang })
    }),
    cancel: vi.fn(),
  })
  class Utterance {
    text: string
    voice: unknown = null
    lang = ''
    constructor(text: string) {
      this.text = text
    }
  }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: Utterance,
  })
  return {
    said,
    synth,
    setVoices(next: FakeVoice[]) {
      voices = next
      target.dispatchEvent(new Event('voiceschanged'))
    },
  }
}
const voice = (lang: string, localService = true): FakeVoice => ({
  lang,
  name: lang,
  localService,
  default: false,
  voiceURI: lang,
})

afterEach(() => {
  Reflect.deleteProperty(window, 'speechSynthesis')
  Reflect.deleteProperty(window, 'SpeechSynthesisUtterance')
  resetSpeechPrime()
})

test('without the Web Speech API nothing is said and the coach is unsupported', () => {
  expect(canSpeak()).toBe(false)
  expect(coachVoice()).toBeNull()
  expect(speak('Chalo')).toBe(false)
  primeSpeech() // no throw
  const { result } = renderHook(() => useVoiceState())
  expect(result.current).toBe('unsupported')
})

test('speaks with the on-device Indian English voice, replacing anything still being said', () => {
  const s = installSpeech([voice('en-US'), voice('en-IN'), voice('hi-IN')])
  expect(speak('Chalo Rutu.')).toBe(true)
  expect(s.synth.cancel).toHaveBeenCalledOnce()
  expect(s.said).toEqual([{ text: 'Chalo Rutu.', voice: voice('en-IN'), lang: 'en-IN' }])
})

test('with only cloud voices it says nothing: the text would leave the device', () => {
  const s = installSpeech([voice('en-IN', false), voice('hi-IN', false)])
  expect(canSpeak()).toBe(true)
  expect(speak('Chalo Rutu.')).toBe(false)
  expect(s.said).toEqual([])
})

test('the voice state follows voices as they load', () => {
  const s = installSpeech([])
  const { result } = renderHook(() => useVoiceState())
  expect(result.current).toBe('loading')
  act(() => {
    s.setVoices([voice('en-IN', false)])
  })
  expect(result.current).toBe('none')
  act(() => {
    s.setVoices([voice('en-IN', false), voice('en-GB')])
  })
  expect(result.current).toBe('ready')
})

test('priming (for iOS) says one silent, empty line once per page', () => {
  const s = installSpeech([voice('en-IN')])
  primeSpeech()
  primeSpeech()
  expect(s.said).toEqual([{ text: '', voice: null, lang: '' }])
})

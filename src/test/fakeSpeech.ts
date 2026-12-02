// A minimal Web Speech API for tests (jsdom has none): records what was said.
import { vi } from 'vitest'

export interface FakeVoice {
  lang: string
  name: string
  localService: boolean
  default: boolean
  voiceURI: string
}

export const fakeVoice = (lang: string, localService = true): FakeVoice => ({
  lang,
  name: lang,
  localService,
  default: false,
  voiceURI: lang,
})

export function installSpeech(initial: FakeVoice[]) {
  let voices = initial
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

export function removeSpeech() {
  Reflect.deleteProperty(window, 'speechSynthesis')
  Reflect.deleteProperty(window, 'SpeechSynthesisUtterance')
}

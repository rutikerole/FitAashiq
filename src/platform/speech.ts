// The voice coach's speaker (ADR-028), over the Web Speech API. A progressive enhancement: where
// the browser can't speak, the setting is hidden; where it has only cloud voices, it stays off
// (the line has the person's name and workout in it, and data never leaves the device).
import { useSyncExternalStore } from 'react'
import { pickVoice } from '../core/voice.ts'

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

/** The on-device voice the coach uses; null while none has loaded, or if there is none. */
export function coachVoice(): SpeechSynthesisVoice | null {
  if (!canSpeak()) return null
  return pickVoice(window.speechSynthesis.getVoices())
}

/** Says `text`, replacing anything still being said. False when no on-device voice exists. */
export function speak(text: string): boolean {
  const voice = coachVoice()
  if (!voice) return false
  const line = new SpeechSynthesisUtterance(text)
  line.voice = voice
  line.lang = voice.lang
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(line)
  return true
}

let primed = false
/**
 * iOS speaks only after a first utterance started inside a tap. Called from a tap (Set done)
 * while the coach is on, once per page: an empty, silent line.
 */
export function primeSpeech() {
  if (primed || !canSpeak()) return
  primed = true
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
}

/** Test hook: a fresh page. */
export function resetSpeechPrime() {
  primed = false
}

function subscribe(onChange: () => void) {
  if (!canSpeak()) return () => undefined
  // Chrome loads its voices after the page: the first getVoices() is often empty.
  const synth = window.speechSynthesis
  synth.addEventListener('voiceschanged', onChange)
  return () => {
    synth.removeEventListener('voiceschanged', onChange)
  }
}

export type VoiceState = 'unsupported' | 'loading' | 'none' | 'ready'

function snapshot(): VoiceState {
  if (!canSpeak()) return 'unsupported'
  if (coachVoice()) return 'ready'
  return window.speechSynthesis.getVoices().length === 0 ? 'loading' : 'none'
}

/** Whether the coach can speak here, kept current as voices load. */
export function useVoiceState(): VoiceState {
  return useSyncExternalStore(subscribe, snapshot, () => 'unsupported')
}

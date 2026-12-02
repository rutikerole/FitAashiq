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

let pending: ReturnType<typeof setTimeout> | null = null
/** The coach's own line while it is waiting or being said; null once it has ended. */
let live: SpeechSynthesisUtterance | null = null

/**
 * Says `text` (after `delayMs`, if given), replacing anything still being said or waiting to be.
 * False when no on-device voice exists.
 */
export function speak(text: string, delayMs = 0): boolean {
  const voice = coachVoice()
  if (!voice) return false
  stopSpeech()
  const say = () => {
    pending = null
    const line = new SpeechSynthesisUtterance(text)
    line.voice = voice
    line.lang = voice.lang
    const ended = () => {
      if (live === line) live = null
    }
    line.onend = ended
    line.onerror = ended
    live = line
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(line)
  }
  if (delayMs > 0) pending = setTimeout(say, delayMs)
  else say()
  return true
}

/**
 * Silences the coach: a line still waiting is dropped, and one being said is cut off. Only our
 * own line is cancelled; when the coach is quiet this does nothing.
 */
export function stopSpeech() {
  if (pending !== null) {
    clearTimeout(pending)
    pending = null
  }
  if (live === null) return
  live = null
  if (canSpeak()) window.speechSynthesis.cancel()
}

let primed = false
/**
 * iOS speaks only after a first utterance started inside a tap. Called from a tap (Set done)
 * while the coach is on, once per page: an empty, silent line, on the coach's own on-device
 * voice (never the default, which may be a cloud voice).
 */
export function primeSpeech() {
  if (primed) return
  const voice = coachVoice()
  if (!voice) return
  primed = true
  const line = new SpeechSynthesisUtterance('')
  line.voice = voice
  line.lang = voice.lang
  window.speechSynthesis.speak(line)
}

/** Test hook: a fresh page. */
export function resetSpeechPrime() {
  primed = false
  if (pending !== null) clearTimeout(pending)
  pending = null
  live = null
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

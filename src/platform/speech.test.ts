import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { fakeVoice as voice, installSpeech, removeSpeech } from '../test/fakeSpeech.ts'
import {
  canSpeak,
  coachVoice,
  primeSpeech,
  resetSpeechPrime,
  speak,
  useVoiceState,
} from './speech.ts'

afterEach(() => {
  removeSpeech()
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

test('priming (for iOS) says one silent, empty line once per page, on the coach’s voice', () => {
  const s = installSpeech([voice('en-IN')])
  primeSpeech()
  primeSpeech()
  expect(s.said).toEqual([{ text: '', voice: voice('en-IN'), lang: 'en-IN' }])
})

test('with only cloud voices nothing is primed either', () => {
  const s = installSpeech([voice('en-IN', false)])
  primeSpeech()
  expect(s.said).toEqual([])
})

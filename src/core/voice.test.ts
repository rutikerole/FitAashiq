// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { pickVoice, voiceLine, type VoiceInfo, type VoiceSet } from './voice.ts'

const set = (over: Partial<VoiceSet> = {}): VoiceSet => ({
  name: 'Rutu',
  exercise: 'Leg Press',
  setNo: 2,
  weight: 10,
  value: 10,
  load: 'weight',
  units: 'metric',
  ...over,
})

describe('voiceLine', () => {
  test('names the person, the exercise, the set, the weight and the reps', () => {
    expect(voiceLine(set())).toBe('Chalo Rutu. Leg Press, set 2. 10 kilo, 10 reps.')
  })
  test('pounds in imperial; decimals are said as shown', () => {
    expect(voiceLine(set({ units: 'imperial', weight: 135, value: 8 }))).toBe(
      'Chalo Rutu. Leg Press, set 2. 135 pounds, 8 reps.',
    )
    expect(voiceLine(set({ weight: 32.5 }))).toBe(
      'Chalo Rutu. Leg Press, set 2. 32.5 kilo, 10 reps.',
    )
    expect(voiceLine(set({ units: 'imperial', weight: 1, value: 1 }))).toBe(
      'Chalo Rutu. Leg Press, set 2. 1 pound, 1 rep.',
    )
  })
  test('bodyweight: just the reps, or the reps plus the added weight', () => {
    expect(voiceLine(set({ exercise: 'Push-up', load: 'reps', weight: null, value: 12 }))).toBe(
      'Chalo Rutu. Push-up, set 2. 12 reps.',
    )
    expect(voiceLine(set({ exercise: 'Dip', load: 'reps', weight: 5, value: 8 }))).toBe(
      'Chalo Rutu. Dip, set 2. 8 reps, plus 5 kilo.',
    )
    expect(voiceLine(set({ load: 'reps', weight: 0, value: 8 }))).toBe(
      'Chalo Rutu. Leg Press, set 2. 8 reps.',
    )
  })
  test('timed sets in seconds; one side at a time says so', () => {
    expect(voiceLine(set({ exercise: 'Plank', load: 'time', weight: null, value: 45 }))).toBe(
      'Chalo Rutu. Plank, set 2. 45 seconds.',
    )
    expect(voiceLine(set({ load: 'time', weight: null, value: 1 }))).toBe(
      'Chalo Rutu. Leg Press, set 2. 1 second.',
    )
    expect(voiceLine(set({ exercise: 'Lunge', perSide: true }))).toBe(
      'Chalo Rutu. Lunge, set 2. 10 kilo, 10 reps per side.',
    )
  })
  test('no nickname: "Aashiq", as in the copy bank', () => {
    expect(voiceLine(set({ name: '  ' }))).toBe('Chalo Aashiq. Leg Press, set 2. 10 kilo, 10 reps.')
  })
})

describe('pickVoice', () => {
  const v = (lang: string, localService = true, extra: Partial<VoiceInfo> = {}): VoiceInfo => ({
    lang,
    name: `${lang}${localService ? '' : ' (cloud)'}`,
    localService,
    ...extra,
  })
  test('Indian English first, then Hindi', () => {
    expect(pickVoice([v('en-US'), v('hi-IN'), v('en-IN')])?.lang).toBe('en-IN')
    expect(pickVoice([v('en-US'), v('hi-IN')])?.lang).toBe('hi-IN')
    expect(pickVoice([v('en_IN')])?.lang).toBe('en_IN') // Android's spelling
  })
  test('then the device default, then any English voice, then any voice', () => {
    expect(pickVoice([v('fr-FR'), v('de-DE', true, { default: true }), v('en-GB')])?.lang).toBe(
      'de-DE',
    )
    expect(pickVoice([v('fr-FR'), v('en-GB')])?.lang).toBe('en-GB')
    expect(pickVoice([v('fr-FR')])?.lang).toBe('fr-FR')
  })
  test('never a cloud voice: the line has the person’s name and workout in it', () => {
    expect(pickVoice([v('en-IN', false), v('en-US')])?.lang).toBe('en-US')
    expect(pickVoice([v('en-IN', false), v('hi-IN', false, { default: true })])).toBeNull()
    expect(pickVoice([])).toBeNull()
  })
})

test('a dumbbell pair says the weight is per hand (pass 84)', () => {
  expect(
    voiceLine(set({ exercise: 'Dumbbell Bench Press', weight: 15, value: 8, perHand: true })),
  ).toBe('Chalo Rutu. Dumbbell Bench Press, set 2. 15 kilo per hand, 8 reps.')
  expect(voiceLine(set({ units: 'imperial', weight: 30, perHand: true }))).toBe(
    'Chalo Rutu. Leg Press, set 2. 30 pounds per hand, 10 reps.',
  )
})

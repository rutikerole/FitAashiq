// Muscle chitthi (ADR-027): love letters from the person's muscles. Kind, funny, never about how
// a body looks, never "push through it". Tokens: {days} {sets} {exercise}. Lazy-loaded with the
// letter (letters.ts), never in the first download.
import type { MuscleGroup } from '../types.ts'

/**
 * miss: a group the plan trains has waited 8+ days. praise: the group trained most this week.
 * record: a new record this week. deload: a deload week (only this kind is sent then).
 */
export type LetterKind = 'miss' | 'praise' | 'record' | 'deload'

export interface LetterTemplate {
  id: string
  kind: LetterKind
  /** Written for one muscle group only. */
  group?: MuscleGroup
  body: string
}

/** How each group signs: its name, and "yours" with the right Hindi gender and number. */
export const MUSCLE: Record<MuscleGroup, { name: string; yours: string }> = {
  chest: { name: 'Chest', yours: 'Tumhari Chest' },
  shoulders: { name: 'Kandhe', yours: 'Tumhare Kandhe' },
  back: { name: 'Peeth', yours: 'Tumhari Peeth' },
  biceps: { name: 'Biceps', yours: 'Tumhare Biceps' },
  triceps: { name: 'Triceps', yours: 'Tumhare Triceps' },
  quads: { name: 'Quads', yours: 'Tumhare Quads' },
  hamstrings: { name: 'Hamstrings', yours: 'Tumhare Hamstrings' },
  glutes: { name: 'Glutes', yours: 'Tumhare Glutes' },
  calves: { name: 'Calves', yours: 'Tumhare Calves' },
  core: { name: 'Core', yours: 'Tumhara Core' },
}
export const ALL_MUSCLES = 'Tumhari saari Muscles'

export const LETTER_TEMPLATES: readonly LetterTemplate[] = [
  // ---------- miss: any group ----------
  {
    id: 'miss-01',
    kind: 'miss',
    body: '{days} din ho gaye. Na call, na message, na ek set. Hum theek hain, bas thoda yaad kar rahe the.',
  },
  {
    id: 'miss-02',
    kind: 'miss',
    body: 'Aaj phir tumhara intezaar kiya. Koi baat nahi. Jab time mile, ek chhota sa set hi sahi.',
  },
  {
    id: 'miss-03',
    kind: 'miss',
    body: '{days} din se ek bhi rep nahi. Hum naraz nahi hain. Bas thode se akele hain.',
  },
  {
    id: 'miss-04',
    kind: 'miss',
    body: 'Suna hai aajkal bahut busy ho. Hum samajhte hain. Bas itna yaad rakhna, hum yahin hain.',
  },
  {
    id: 'miss-05',
    kind: 'miss',
    body: 'Baaki muscles ko workout mil raha hai aur hum yahan diary likh rahe hain. {days} din, gin ke.',
  },
  {
    id: 'miss-06',
    kind: 'miss',
    body: 'Pichli mulaqat kitni achhi thi. {days} din ho gaye. Agli date kab?',
  },
  {
    id: 'miss-07',
    kind: 'miss',
    body: 'Hum zyada kuch nahi maangte. Bas hafte mein ek mulaqat. Halke weight se bhi chalega.',
  },
  {
    id: 'miss-08',
    kind: 'miss',
    body: 'Dil ki baat kahein? {days} din ki doori thodi lambi lag rahi hai.',
  },
  // ---------- miss: one group ----------
  {
    id: 'miss-chest',
    kind: 'miss',
    group: 'chest',
    body: 'Dil ke sabse paas toh hum hi rehte hain. Phir bhi {days} din se yaad nahi aayi?',
  },
  {
    id: 'miss-shoulders',
    kind: 'miss',
    group: 'shoulders',
    body: 'Tumhara har bojh humne uthaya hai. {days} din ho gaye, ek press pe milte hain?',
  },
  {
    id: 'miss-back',
    kind: 'miss',
    group: 'back',
    body: 'Peeth peeche bhi hum tumhari taareef hi karte hain. Par {days} din se mulaqat nahi hui.',
  },
  {
    id: 'miss-biceps',
    kind: 'miss',
    group: 'biceps',
    body: 'Har photo mein hum aage rehte hain. Phir {days} din se ek curl bhi nahi?',
  },
  {
    id: 'miss-triceps',
    kind: 'miss',
    group: 'triceps',
    body: 'Sab biceps ki baat karte hain, kaam toh hum bhi karte hain. {days} din se koi push nahi?',
  },
  {
    id: 'miss-quads',
    kind: 'miss',
    group: 'quads',
    body: 'Seedhiyaan chadhte waqt humari yaad aayi? {days} din se mile nahi.',
  },
  {
    id: 'miss-hamstrings',
    kind: 'miss',
    group: 'hamstrings',
    body: 'Hum peeche rehte hain, isliye bhool gaye kya? {days} din ho gaye.',
  },
  {
    id: 'miss-glutes',
    kind: 'miss',
    group: 'glutes',
    body: 'Hum peeche reh gaye, literally. {days} din se ek hip thrust bhi nahi.',
  },
  {
    id: 'miss-calves',
    kind: 'miss',
    group: 'calves',
    body: 'Hum chhote hain, par roz tumhe chalaate hain. {days} din se ek raise bhi nahi?',
  },
  {
    id: 'miss-core',
    kind: 'miss',
    group: 'core',
    body: 'Hum tumhare center mein hain, literally. Phir bhi {days} din ki doori?',
  },
  // ---------- praise: the group trained most this week ----------
  {
    id: 'praise-01',
    kind: 'praise',
    body: 'Is hafte {sets} sets! Itna pyaar? Hum toh sharma gaye.',
  },
  {
    id: 'praise-02',
    kind: 'praise',
    body: 'Is hafte tumne humpe itna dhyaan diya, {sets} sets. Shukriya. Ab thoda aaram bhi dena.',
  },
  {
    id: 'praise-03',
    kind: 'praise',
    body: 'Khabar pakki hai: is hafte tumhare favourite hum hi the. {sets} sets, saboot ke saath.',
  },
  {
    id: 'praise-04',
    kind: 'praise',
    body: '{sets} sets is hafte. Baaki muscles jal rahe hain, hum muskura rahe hain.',
  },
  {
    id: 'praise-05',
    kind: 'praise',
    body: 'Itni mehnat dekh ke dil garden garden ho gaya. Ab neend bhi poori lena.',
  },
  {
    id: 'praise-chest',
    kind: 'praise',
    group: 'chest',
    body: 'Is hafte {sets} sets. Dil ke paas rehne waalon ki taraf se, dil se thank you.',
  },
  {
    id: 'praise-back',
    kind: 'praise',
    group: 'back',
    body: 'Peeth peeche nahi, saamne se keh rahe hain: is hafte kamaal kar diya.',
  },
  {
    id: 'praise-quads',
    kind: 'praise',
    group: 'quads',
    body: 'Is hafte {sets} sets. Ab toh seedhiyaan bhi humse darti hain.',
  },
  // ---------- record ----------
  {
    id: 'record-01',
    kind: 'record',
    body: '{exercise} pe naya record! Hum ab tak sambhal nahi paaye. Aise hi pyaar se badhte raho.',
  },
  {
    id: 'record-02',
    kind: 'record',
    body: 'Kal raat sab muscles mein bas ek hi charcha thi: {exercise} ka naya record.',
  },
  {
    id: 'record-03',
    kind: 'record',
    body: '{exercise} ka naya record. Humne toh pehle hi kaha tha, tum kar loge.',
  },
  {
    id: 'record-04',
    kind: 'record',
    body: 'Naya record, {exercise} pe. Is khushi mein aaj ka aaram humari taraf se.',
  },
  {
    id: 'record-05',
    kind: 'record',
    body: '{exercise} pe record bhi toda, aur dil bhi jeet liya. Proud hain tumpe.',
  },
  // ---------- deload: only this, in a deload week ----------
  {
    id: 'deload-01',
    kind: 'deload',
    body: 'Is hafte halka rakhne ka shukriya. Hum andar hi andar aur strong ho rahe hain.',
  },
  {
    id: 'deload-02',
    kind: 'deload',
    body: 'Deload week hai, guilt nahi. Aaram bhi training ka hissa hai. Wapas aur dum se milenge.',
  },
  {
    id: 'deload-03',
    kind: 'deload',
    body: 'Halka weight, poora dil. Is hafte bas mazze se karo. Hum recover kar rahe hain.',
  },
  {
    id: 'deload-04',
    kind: 'deload',
    body: 'Thoda aaram, thoda pyaar. Agle hafte se phir wahi dhamaal.',
  },
]

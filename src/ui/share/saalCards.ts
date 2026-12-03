// "Saal bhar ka ishq" (ADR-034): the year as a story of cards. Pure: a Wrapped year and the
// units in, the cards out. The screen and the shared PNG are both drawn from these cards, so
// they never disagree. No card has a field for a name: what leaves the phone says "Aashiq".
import { MUSCLE } from '../../core/data/letters.ts'
import { LEVELS } from '../../core/engine/rishta.ts'
import { exercise, hasExercise } from '../../core/engine/candidates.ts'
import type { FunIconId } from '../../core/fun/icons.ts'
import { bigNumber, hours } from '../../core/stats/format.ts'
import type { LiftRecord } from '../../core/stats/records.ts'
import type { Wrapped } from '../../core/stats/wrapped.ts'
import type { Heat } from '../../core/stats/calendar.ts'
import type { RegionId } from '../../core/types.ts'
import { formatWeight, KG_PER_LB, type Units } from '../../core/units.ts'

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/**
 * One month of the hearts calendar: its days in order (day 1 first, seven to a row), null where
 * the day is outside the window. The last 365 days touch one month twice (4–31 December last year
 * and 1–3 December this year): its days never overlap, so it is one block.
 */
export interface HeartMonth {
  label: string
  days: (Heat | null)[]
}

export type SaalHero =
  | { kind: 'heart' }
  | { kind: 'calendar'; months: HeartMonth[] }
  | { kind: 'plate' }
  | { kind: 'icon'; icon: FunIconId }
  | { kind: 'mark' }
  | { kind: 'months'; bars: { label: string; dates: number; best: boolean }[] }
  | { kind: 'flame'; weeks: number }
  | { kind: 'trophy' }
  | { kind: 'body'; heat: Partial<Record<RegionId, number>> }
  | { kind: 'rishta'; level: number; of: number }
  | { kind: 'recap'; rows: { label: string; value: string }[] }

export type SaalCardId =
  | 'intro'
  | 'calendar'
  | 'kg'
  | 'heaviest'
  | 'love'
  | 'month'
  | 'streak'
  | 'records'
  | 'body'
  | 'rishta'
  | 'recap'

export interface SaalCard {
  id: SaalCardId
  /** Small caps over the hero: "PEHLI MOHABBAT". */
  kicker: string
  /** The number that counts up, and how it is written ("57.2 lakh"); null for a word card. */
  value: number | null
  show: (n: number) => string
  /** After the number: "kg", "dates". */
  unit: string | null
  /** A big word instead of (or above) the number: an exercise, a month, a level. */
  title: string | null
  /** The love line, in the serif. */
  line: string
  /** Small print: how a number was worked out, or the detail behind it. */
  note: string | null
  hero: SaalHero
  /** Everything the card says, for a screen reader (the hero is decoration). */
  speech: string
}

const whole = (n: number) => bigNumber(n)
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** "1.8 lakh kg" / "412.3K lb", as Progress writes its lifetime total. */
function weightTotal(
  kg: number,
  units: Units,
): { value: number; show: (n: number) => string; unit: string } {
  return units === 'metric'
    ? { value: kg, show: (n) => bigNumber(n), unit: 'kg' }
    : { value: kg / KG_PER_LB, show: (n) => bigNumber(n, 'western'), unit: 'lb' }
}

/** "142.5 kg e1RM" / "20 reps", as the records wall writes a tile. */
export function recordText(r: LiftRecord, units: Units): string {
  switch (r.metric) {
    case 'e1rm':
      return `${formatWeight(r.best, units)} e1RM`
    case 'kg':
      return `${formatWeight(r.best, units)} max`
    case 'reps':
      return `${String(r.best)} reps`
    case 'sec':
      return `${String(r.best)} s hold`
  }
}

const dayText = (t: number) =>
  `${String(new Date(t).getDate())} ${MONTH_NAMES[new Date(t).getMonth()] ?? ''} ${String(new Date(t).getFullYear())}`

const nameOf = (id: string) => (hasExercise(id) ? exercise(id).name : id)

/** The hearts calendar: twelve months, one heart per day, in the window's order. */
export function heartMonths(w: Wrapped): HeartMonth[] {
  const heat = new Map<string, Heat>()
  for (const week of w.calendar.weeks)
    for (const d of week.days)
      if (d.at >= w.window.start && d.at < w.window.end) heat.set(d.key, d.heat)
  const blocks = new Map<number, HeartMonth>()
  for (const m of w.months) {
    const len = new Date(m.year, m.month + 1, 0).getDate()
    let block = blocks.get(m.month)
    if (!block) {
      block = { label: (MONTH_NAMES[m.month] ?? '').slice(0, 3), days: [] }
      blocks.set(m.month, block)
    }
    for (let d = 1; d <= len; d++) {
      const day = heat.get(`${m.key}-${String(d).padStart(2, '0')}`) ?? null
      if (day !== null || block.days[d - 1] === undefined) block.days[d - 1] = day
    }
  }
  return [...blocks.values()]
}

/** The year's cards, in story order. A card with nothing true to say is left out. */
export function saalCards(w: Wrapped, units: Units): SaalCard[] {
  const cards: SaalCard[] = []
  const t = w.totals
  const year = w.window.kind === 'year' ? w.window.label : null
  const when = year ?? 'pichle 365 din'
  const dates = (n: number) => plural(n, 'date', 'dates')

  cards.push({
    id: 'intro',
    kicker: year ?? 'PICHLE 365 DIN',
    value: t.workouts,
    show: whole,
    unit: dates(t.workouts),
    title: 'Saal bhar ka ishq',
    line: 'Ek saal. Ek hi mehboob. Chalo, kahaani sunaate hain.',
    note: null,
    hero: { kind: 'heart' },
    speech: `Saal bhar ka ishq, ${year ?? 'the last 365 days'}. ${String(t.workouts)} ${dates(t.workouts)}.`,
  })

  const perWeek = Math.round((t.workouts / 52) * 10) / 10
  cards.push({
    id: 'calendar',
    kicker: 'ISHQ CALENDAR',
    value: w.activeDays,
    show: whole,
    unit: plural(w.activeDays, 'din', 'din'),
    title: null,
    line: 'Har dil ek din, jab tum milne aaye.',
    note: `Hafte mein ${String(perWeek)} dates, ${when}`,
    hero: { kind: 'calendar', months: heartMonths(w) },
    speech: `Ishq calendar: ${String(w.activeDays)} days with a workout, about ${String(perWeek)} a week. Each day is a heart, brighter on bigger days.`,
  })

  if (t.kg > 0) {
    const total = weightTotal(t.kg, units)
    cards.push({
      id: 'kg',
      kicker: 'KUL PYAAR, KILO MEIN',
      value: total.value,
      show: total.show,
      unit: total.unit,
      title: null,
      line: 'Itna pyaar koi uthaata hai kya?',
      note: `${hours(t.ms)} ghante saath · har set ka weight × reps`,
      hero: { kind: 'plate' },
      speech: `Total lifted: ${total.show(total.value)} ${total.unit}, over ${hours(t.ms)} hours together.`,
    })
  } else if (t.reps > 0) {
    const show = (n: number) => bigNumber(n, units === 'metric' ? 'indian' : 'western')
    cards.push({
      id: 'kg',
      kicker: 'KUL PYAAR, REPS MEIN',
      value: t.reps,
      show,
      unit: 'reps',
      title: null,
      line: 'Har rep ek vaada. Saare nibhaaye.',
      note: `${hours(t.ms)} ghante saath`,
      hero: { kind: 'plate' },
      speech: `Total reps: ${show(t.reps)}, over ${hours(t.ms)} hours together.`,
    })
  }

  const h = w.heaviest
  if (h?.equivalent) {
    const eq = h.equivalent
    const byKg = h.kg > 0
    const total = byKg ? weightTotal(h.kg, units) : null
    // The summary's own line, word for word; it was said that day, so it is quoted.
    const quote = `“${eq.text}”`
    cards.push({
      id: 'heaviest',
      kicker: byKg ? 'SABSE BHAARI DIN' : 'SABSE LAMBI DATE',
      value: total ? total.value : h.reps,
      show: total ? total.show : whole,
      unit: total ? total.unit : 'reps',
      title: dayText(h.at),
      line: quote,
      note: eq.note,
      hero: { kind: 'icon', icon: eq.icon },
      speech: `${byKg ? 'Heaviest day' : 'Biggest day'}: ${dayText(h.at)}, ${total ? `${total.show(total.value)} ${total.unit}` : `${String(h.reps)} reps`}. That day's summary said: ${eq.text}.${eq.note ? ` ${eq.note}.` : ''}`,
    })
  }

  if (w.firstLove) {
    const name = nameOf(w.firstLove.exerciseId)
    cards.push({
      id: 'love',
      kicker: 'PEHLI MOHABBAT',
      value: w.firstLove.dates,
      show: whole,
      unit: `${dates(w.firstLove.dates)} saath`,
      title: name,
      line: 'Sabse zyada isi se mile. Pehla pyaar bhoola nahi jaata.',
      note: null,
      hero: { kind: 'mark' },
      speech: `Pehli mohabbat: ${name}, on ${String(w.firstLove.dates)} ${dates(w.firstLove.dates)}.`,
    })
  }

  if (w.loyalMonth) {
    const m = w.loyalMonth
    const name = MONTH_NAMES[m.month] ?? ''
    cards.push({
      id: 'month',
      kicker: 'SABSE WAFADAR MAHINA',
      value: m.dates,
      show: whole,
      unit: dates(m.dates),
      title: name,
      line: 'Is mahine gym ne tumhe sabse zyada dekha.',
      note: null,
      hero: {
        kind: 'months',
        bars: w.months.map((x) => ({
          label: (MONTH_NAMES[x.month] ?? '').slice(0, 1),
          dates: x.dates,
          best: x.key === m.key,
        })),
      },
      speech: `Most loyal month: ${name} ${String(m.year)}, ${String(m.dates)} ${dates(m.dates)}.`,
    })
  }

  cards.push({
    id: 'streak',
    kicker: 'LAGAATAAR',
    value: w.bestRun,
    show: whole,
    unit: plural(w.bestRun, 'hafta', 'hafte'),
    title: null,
    line:
      w.bestRun >= 4
        ? 'Har hafte ka vaada, hafte dar hafte nibhaaya.'
        : w.bestRun > 0
          ? 'Shuruaat ho gayi. Agle saal yeh line lambi hogi.'
          : 'Lagaataar wala record agle saal ka. Hum intezaar karenge.',
    note: 'Sabse lamba silsila: hafte ka goal poora, bina toote',
    hero: { kind: 'flame', weeks: w.bestRun },
    speech: `Longest streak: ${String(w.bestRun)} ${plural(w.bestRun, 'week', 'weeks')} in a row with the weekly goal met.`,
  })

  {
    const best = w.bestRecord
    const bestLine = best ? `${nameOf(best.exerciseId)} · ${recordText(best, units)}` : null
    cards.push({
      id: 'records',
      kicker: 'NAYE RECORDS',
      value: w.records,
      show: whole,
      unit: plural(w.records, 'record', 'records'),
      title: null,
      line:
        w.records > 0
          ? 'Har record ek naya prem-patra.'
          : 'Is saal records ne break liya. Tumne nahi.',
      note: bestLine ? `Sabse bada: ${bestLine}` : null,
      hero: { kind: 'trophy' },
      speech: `New records: ${String(w.records)}.${bestLine ? ` The biggest: ${bestLine}.` : ''}`,
    })
  }

  if (w.loved) {
    const loved = MUSCLE[w.loved.group].name
    const ghost = w.ghosted ? MUSCLE[w.ghosted.group].name : null
    cards.push({
      id: 'body',
      kicker: 'SAAL BHAR KI BODY',
      value: null,
      show: whole,
      unit: null,
      title: loved,
      line: ghost
        ? `${ghost} ko call kar lo. Yaad kar rahe hain.`
        : 'Kisi ko ghost nahi kiya. Sabko barabar pyaar.',
      note: `${loved} ko sabse zyada pyaar mila${ghost ? ` · ${ghost} ko sabse kam` : ''}`,
      hero: { kind: 'body', heat: w.heat },
      speech: `Most loved muscles: ${loved}.${ghost ? ` ${ghost} got the least. Give them a call.` : ' Nobody was ghosted.'} The body map shows each muscle's average week.`,
    })
  }

  {
    const from = LEVELS[w.rishta.from - 1]
    const to = LEVELS[w.rishta.to - 1]
    if (to) {
      const moved = from && from.level !== to.level
      cards.push({
        id: 'rishta',
        kicker: 'RISHTA',
        value: null,
        show: whole,
        unit: null,
        title: to.name,
        line: moved ? `${from.name} se ${to.name} tak. Kya safar tha.` : to.line,
        note: `Level ${String(to.level)} of ${String(LEVELS.length)}`,
        hero: { kind: 'rishta', level: to.level, of: LEVELS.length },
        speech: `Rishta: ${moved ? `from ${from.name} to ` : ''}${to.name}, level ${String(to.level)} of ${String(LEVELS.length)}.`,
      })
    }
  }

  {
    const rows: { label: string; value: string }[] = [{ label: 'Dates', value: whole(t.workouts) }]
    if (t.kg > 0) {
      const total = weightTotal(t.kg, units)
      rows.push({ label: 'Pyaar uthaaya', value: `${total.show(total.value)} ${total.unit}` })
    } else if (t.reps > 0) rows.push({ label: 'Reps', value: whole(t.reps) })
    rows.push({ label: 'Ghante saath', value: hours(t.ms) })
    if (w.bestRun > 0)
      rows.push({
        label: 'Lagaataar',
        value: `${String(w.bestRun)} ${plural(w.bestRun, 'hafta', 'hafte')}`,
      })
    rows.push({ label: 'Naye records', value: whole(w.records) })
    if (w.firstLove) rows.push({ label: 'Pehli mohabbat', value: nameOf(w.firstLove.exerciseId) })
    cards.push({
      id: 'recap',
      kicker: year ? `SAAL BHAR KA ISHQ · ${year}` : 'SAAL BHAR KA ISHQ',
      value: null,
      show: whole,
      unit: null,
      title: 'Aashiq ka saal',
      line: 'Agle saal bhi? Haan, pakka.',
      note: null,
      hero: { kind: 'recap', rows },
      speech: `The year in short. ${rows.map((r) => `${r.label}: ${r.value}`).join('. ')}.`,
    })
  }

  return cards
}

/** "fitaashiq-saal-2025-love.png": the year (or the day the last 365 days end) and the card. */
export function saalFileName(w: Wrapped, card: SaalCard): string {
  return `fitaashiq-saal-${w.window.key}-${card.id}.png`
}

// Turns the engine's rule ids into plain-language explanations ("Why this plan", "Kyun?").
// The text is generated from the same rules the engine applied, so it can't drift from them.
import { PER_HAND } from '../perHand.ts'
import { GROUP_LABEL, region } from '../data/regions.ts'
import type { Goal, Note, ReasonId, RegionId, SplitId, Target, WarningId } from '../types.ts'
import { formatWeight, type Units } from '../units.ts'
import type { PlanFacts } from './facts.ts'

export interface Explanation {
  title: string
  body: string
}

export const SPLIT_LABEL: Record<SplitId, string> = {
  full_body: 'Full body',
  upper_lower: 'Upper / Lower',
  ul_ppl: 'Upper / Lower + Push / Pull / Legs',
  ppl: 'Push / Pull / Legs',
  fb_ul: 'Full body + Upper / Lower',
}

export const GOAL_LABEL: Record<Goal, string> = {
  muscle: 'Build muscle',
  strength: 'Get stronger',
  fat_loss: 'Lose fat',
  recomp: 'Recomp',
  general: 'General fitness',
}

const s = (v: string | number | undefined) => String(v ?? '')

/** "1 pair", "2 pairs", "1–2 pairs", "Up to 2 pairs": the real range across the week's days. */
function pairCount(min: number, max: number): string {
  const unit = max === 1 ? 'pair' : 'pairs'
  if (min === max) return `${String(max)} ${unit}`
  if (min === 0) return `Up to ${String(max)} ${unit}`
  return `${String(min)}–${String(max)} ${unit}`
}

/** "chest 2×, back 2×, legs 2× and shoulders 1×" (or "shoulders not at all"). */
function weekly(facts: PlanFacts): string {
  const parts = Object.entries<number>(facts.groupDays).map(([g, n]) =>
    n === 0 ? `${g} not at all` : `${g} ${String(n)}×`,
  )
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1) ?? ''}`
}

const span = ([lo, hi]: readonly [number, number]) =>
  lo === hi ? String(lo) : `${String(lo)}–${String(hi)}`

/**
 * `facts` (planFacts) are what the plan really delivers; every claim about frequency, reps and
 * effort is stated from them, never assumed from the split or goal.
 */
export function explainReason(note: Note<ReasonId>, facts: PlanFacts): Explanation {
  const p = note.params
  const twice = facts.bigMinDays >= 2
  const allBig = facts.bigMinDays >= 1
  const weighted8 = facts.weightedMinReps !== null && facts.weightedMinReps >= 8
  switch (note.id) {
    case 'split':
      return {
        title: `${SPLIT_LABEL[p.split as SplitId]}, ${s(p.days)} day${p.days === 1 ? '' : 's'} a week`,
        body:
          p.days === 1
            ? `One day a week works when it is full body: ${allBig ? 'every big muscle gets' : 'the big muscles that fit get'} a hard dose. It is the minimum that still builds strength.`
            : p.split === 'full_body'
              ? twice
                ? 'Full-body sessions hit every muscle on most training days. At your schedule that is the most efficient way to train each muscle at least twice a week.'
                : 'Full-body sessions train several big muscles together in every session.'
              : p.split === 'upper_lower'
                ? twice
                  ? 'Upper and lower days let each session go deeper on fewer muscles, while every muscle is still trained twice a week.'
                  : 'Upper and lower days let each session go deeper on fewer muscles.'
                : twice
                  ? 'With this many days, each session focuses on a few muscles and still hits everything about twice a week.'
                  : 'With this many days, each session focuses on a few muscles.',
      }
    case 'frequency':
      return twice
        ? {
            title: 'Big muscles, about twice a week',
            body: 'Chest, back, legs and shoulders are spread over two or more sessions, so every set stays high quality — research favours at least twice a week per muscle. Smaller muscles fit in where time allows.',
          }
        : {
            title: 'Big muscles, not yet twice a week',
            body: `Each week: ${weekly(facts)}. Research favours twice a week per muscle; more training days let the plan spread them.`,
          }
    case 'volume':
      return {
        title: `About ${s(p.sets)} hard sets per muscle per week`,
        body:
          Number(p.extra) > 0
            ? `Your plan has ${s(p.extra)} more working ${Number(p.extra) === 1 ? 'set' : 'sets'} a week than when you started: you recovered well from your training blocks, so the volume went up. Sets that train a muscle indirectly count as half (for example, bench press counts half for triceps).`
            : 'Enough to grow at your level without wrecking recovery. Sets that train a muscle indirectly count as half (for example, bench press counts half for triceps).',
      }
    case 'reps_effort': {
      const reserve = span(facts.rir)
      // Only small isolation moves late in a block reach 0: big lifts always keep reps in hand.
      const toFailure =
        facts.rir[0] === 0 ? ' Only small isolation moves, late in a block, go all the way.' : ''
      return {
        title:
          p.goal === 'strength'
            ? facts.mainReps && facts.mainReps[1] <= 8
              ? 'Heavy first, then volume'
              : 'Main lifts first, then the rest'
            : `Stop ${reserve} reps before failure`,
        body:
          p.goal === 'strength'
            ? `${facts.mainReps ? `Main lifts: ${span(facts.mainReps)} reps. ` : ''}${facts.otherReps ? `Other lifts: ${span(facts.otherReps)} reps. ` : ''}Sets end ${reserve} reps before failure.${toFailure}`
            : `Growth happens across a wide rep range as long as sets are hard. Sets end ${reserve} reps before failure: hard enough to count, never ugly.${toFailure}`,
      }
    }
    case 'progression': {
      // Said for the lifts the plan really has: weights go up, bodyweight moves get harder.
      const when =
        p.experience === 'beginner'
          ? 'Hit the top of the rep range on every set'
          : 'Hit the top of the rep range on every set two sessions in a row'
      const weights = facts.loads.weight > 0
      const others = facts.loads.reps + facts.loads.time > 0
      // Only the kinds of lift the plan has (pass 50).
      const repsLine = 'Bodyweight moves step up to a harder variation, or more reps'
      const timeLine = 'timed holds get 5 seconds longer'
      const bodyweight = [
        facts.loads.reps > 0 ? repsLine : '',
        facts.loads.time > 0
          ? facts.loads.reps > 0
            ? timeLine
            : 'Timed holds get 5 seconds longer'
          : '',
      ]
        .filter(Boolean)
        .join('; ')
        .concat('.')
      return {
        title: 'Double progression',
        body: weights
          ? `${when} and the weight goes up${p.experience === 'beginner' ? ' next time' : ''}. Miss the bottom twice and it comes down 10%.${others ? ` ${bodyweight}` : ''}`
          : `${when}: ${bodyweight.charAt(0).toLowerCase()}${bodyweight.slice(1)} Miss the bottom and the target holds until you get there.`,
      }
    }
    case 'deload':
      return {
        title: `Every ${s(Number(p.weeks) + 1)}th week is lighter`,
        body: `${s(p.weeks)} weeks of building, then one week with half the sets${facts.loads.weight > 0 ? ', slightly lighter weights' : ''} and easier reps so your body catches up. Rest week hai, breakup nahi.`,
      }
    case 'session_fit':
      return {
        title: `Fits in ${s(p.minutes)} minutes`,
        body: `About ${s(p.exercises)} exercises and ${s(p.sets)} working sets per session, with proper rest and a short warm-up included.`,
      }
    case 'supersets':
      return {
        title: 'Supersets save time',
        body: `${pairCount(Number(p.min), Number(p.max))} per session ${Number(p.max) === 1 ? 'is a superset' : 'are supersets'}: one set of each, back to back, then a single rest. They only pair muscles that don't compete (a push with a pull, or shoulders, calves or core with something else), and at least one of the two is quick to set up, so each muscle still gets its full rest. Main lifts always keep their own rest.`,
      }
    case 'equipment':
      return {
        title:
          p.base === 'gym' ? 'Full gym' : p.base === 'home' ? 'Home, with dumbbells' : 'Bodyweight',
        body:
          p.base === 'gym'
            ? 'You get every option. Defaults favour stable, easy-to-progress lifts; swap to anything you prefer.'
            : 'Every slot only shows exercises you can actually do with your kit. Travelling? Use "Aaj ghar pe" on any workout.',
      }
    case 'injuries':
      return {
        title: 'Your injuries were respected',
        body: `Exercises that load the ${s(p.joints).replaceAll('_', ' ')} hard are hidden; gentler ones carry a caution tag. Pain during an exercise means stop and swap. If pain is sharp, getting worse, or comes with swelling or numbness, see a doctor or physio.`,
      }
    case 'youth':
      return {
        title: 'Under-18 mode',
        body: `Technique first: moderate weights${weighted8 ? ', weighted lifts at 8+ reps' : ''}, no max-weight tests and nothing to failure. Learn your lifts with a coach or PE teacher watching if you can.`,
      }
    case 'older':
      return {
        title: p.senior === 1 ? 'Built for 65+' : 'Built for 50+',
        body:
          p.senior === 1
            ? `Stable exercises, moderate weights${weighted8 ? ', weighted lifts at 8+ reps' : ''}, nothing to failure and a longer warm-up. Strength training is one of the best things you can do at any age.`
            : 'A slightly longer warm-up and an extra rep in reserve on big lifts, so you can train hard for years.',
      }
    case 'conservative':
      return {
        title: 'Light start, by design',
        body: 'Because of your health answers, every set stops at least 3 reps before failure until you confirm a doctor has cleared you. You can update that in Settings.',
      }
    case 'pregnancy':
      return {
        title: 'Pregnancy-safe mode',
        body: 'No lying flat, no crunches, no max efforts, at least 3 reps in reserve. Stop and call your provider if you notice bleeding, fluid loss, contractions, dizziness or chest pain.',
      }
    case 'beginner_days_cap':
    case 'age_days_cap':
      return {
        title: `${s(p.days)} days, not ${s(p.asked)}`,
        body:
          note.id === 'age_days_cap'
            ? 'At your age, recovery between sessions matters more than extra sessions. Use the other days for walking, sport or mobility.'
            : 'More days would not add results at your level yet. Use the extra days for walks or mobility.',
      }
    case 'not_used':
      return {
        title: 'What does not change your plan',
        body: 'Height, weight and sex do not change how you should train; the research is clear on that. We keep them only for your body-weight trend and the upcoming diet module.',
      }
  }
}

export function explainWarning(note: Note<WarningId>): Explanation {
  const p = note.params
  switch (note.id) {
    case 'no_option_equipment':
      return {
        title: `${s(p.label)}: no exercise with your kit`,
        body: 'We would rather tell you than fake it. A resistance band or a pull-up bar fixes most gaps.',
      }
    case 'no_option_injury':
      return {
        title: `${s(p.label)}: skipped for safety`,
        body: 'Every exercise for this area loads an injured joint or is not suitable right now. Ask a physio which variation is safe for you.',
      }
    case 'time_tight':
      return {
        title: 'Time is tight',
        body: `With this many days and minutes, ${s(p.regions)}${Number(p.count) > 4 ? ' and others' : ''} get less than ideal volume. Big muscles were prioritised. More time or days fixes it.`,
      }
    case 'band_unlocks':
      return {
        title: `A ₹300 resistance band unlocks ${s(p.count)} more muscle regions`,
        body: 'Bands make side shoulders, upper chest, lats and biceps trainable at home.',
      }
    case 'pullup_bar_unlocks':
      return {
        title: `A doorway pull-up bar unlocks ${s(p.count)} more regions`,
        body: 'The single best upgrade for back training at home.',
      }
  }
}

/** "Kyun?" — why this target. */
export function explainTarget(
  t: Target,
  units: Units,
  loadLabel: 'reps' | 'sec',
  /** A dumbbell pair: every weight here is each dumbbell's (perHand, ADR-030). */
  hand = false,
): string {
  const p = t.params
  const w = (kg: number) => `${formatWeight(kg, units)}${hand ? PER_HAND.spoken : ''}`
  switch (t.rule) {
    case 'calibrate':
      return loadLabel === 'sec'
        ? 'First time: hold with good form and stop when it gets shaky. We will build from there.'
        : `First time: pick a weight you could lift about ${s(p.reps)} times. We calibrate from what you log.`
    case 'add_load':
      return `You hit the top of the range on every set, so the weight goes up by ${w(Number(p.step))}. Reps reset to the bottom of the range.`
    case 'add_rep':
      return 'Same weight, one more rep on your weakest set. Reps first, then weight.'
    case 'rep_ceiling':
      if (p.cap)
        return `You own ${s(p.cap)}+ reps. Make each rep harder now: lower for 3 slow seconds and pause at the bottom, or swap to a tougher variation.`
      return p.next
        ? `The next weight (${w(Number(p.next))}) is a big jump, so earn it with a couple of extra reps first.`
        : 'You own this rep range. Push a few more reps before we make it harder.'
    case 'hold':
      if (p.why === 'fail')
        return 'You hit the reps, but it felt like a fail. Same target again with cleaner reps before anything goes up.'
      return p.why === 'confirm'
        ? 'You hit the top last time. Do it once more to prove it was not a fluke, then the weight goes up.'
        : 'Some sets fell short of the range. Same target again: no shame, just another go.'
    case 'reduce_load':
      return `Two sessions short of the range, so the weight drops 10% from ${w(Number(p.from))}. Build back up with clean reps.`
    case 'harder_variation':
      return `You have outgrown this one. Time to graduate to ${s(p.name)}.`
    case 'add_time':
      return `Add ${s(p.add)} seconds. Small steps, steady progress.`
    case 'deload':
      return 'Deload week: lighter weight, fewer sets, easy reps. Recovery is part of the plan.'
  }
}

export function regionLabel(id: RegionId): string {
  return region(id).label
}

export function groupLabel(id: RegionId): string {
  return GROUP_LABEL[region(id).group]
}

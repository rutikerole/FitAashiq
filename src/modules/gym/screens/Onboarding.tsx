import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { armGhostGuard } from '../../../platform/ghostGuard.ts'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { useToast } from '../../../ui/components/toastContext.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { MIN_AGE } from '../../../core/engine/context.ts'
import type {
  EquipmentBase,
  EquipmentId,
  Experience,
  Goal,
  JointId,
  Profile,
  SessionMinutes,
  Sex,
} from '../../../core/types.ts'
import {
  cmToFeetInches,
  feetInchesToCm,
  fromDisplayWeight,
  toDisplayWeight,
  type Units,
} from '../../../core/units.ts'
import { rebuildPlan, updateSettings } from '../../../db/repo.ts'
import { haptic } from '../../../platform/haptics.ts'
import { requestPersistence } from '../../../platform/storage.ts'
import { Button } from '../../../ui/components/Button.tsx'
import {
  Choice,
  MultiChoice,
  Segmented,
  Stepper,
  Toggle,
} from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Keypad } from '../../../ui/components/Keypad.tsx'
import { LoveLine } from '../../../ui/components/Layout.tsx'
import { SAFETY } from '../safety.ts'
import { cleanNickname, fitNicknameEdit } from '../../../core/text.ts'
import { lineAt } from '../components/rishta/heartFill.ts'
import styles from './Onboarding.module.css'

/** Original screening questions (RESEARCH §A.11; PAR-Q+ cannot be used in an app). */
const SCREEN = [
  { id: 'q1', text: 'A heart condition, or high blood pressure a doctor treats or monitors' },
  { id: 'q2', text: 'Chest pain, pressure or tightness recently — when active or even at rest' },
  { id: 'q3', text: 'Fainted, blacked out, or nearly fell from dizziness in the past year' },
  { id: 'q4', text: 'Unusually breathless with light effort, or waking up short of breath' },
  {
    id: 'q5',
    text: 'Another long-term condition a doctor manages (diabetes, kidney, lung, epilepsy, cancer care…)',
  },
  { id: 'q6', text: 'Regular medicine prescribed by a doctor' },
  { id: 'q7', text: 'A joint, back or muscle problem that heavier exercise might aggravate' },
  {
    id: 'q8',
    text: 'A doctor or physio told you to avoid certain movements or train only supervised',
  },
  { id: 'q9', text: 'Pregnant, or gave birth in the last 12 weeks' },
  { id: 'q10', text: 'Unwell right now (fever, infection) or recovering from surgery' },
] as const
type QId = (typeof SCREEN)[number]['id']

const STEPS = [
  'welcome',
  'name',
  'age',
  'sex',
  'body',
  'experience',
  'goal',
  'days',
  'minutes',
  'equipment',
  'injuries',
  'health',
] as const
type Step = (typeof STEPS)[number]

interface Draft {
  nickname: string
  age: number
  sex: Sex | null
  units: Units
  heightCm: number | null
  weightKg: number | null
  experience: Experience | null
  goal: Goal | null
  days: number | null
  minutes: SessionMinutes | null
  equipment: EquipmentBase | null
  extras: EquipmentId[]
  hurt: 'yes' | 'no' | null
  injuries: JointId[]
  answers: Partial<Record<QId, boolean>>
  noneApply: boolean
  cleared: boolean
}

function draftFrom(p: Profile | undefined, units: Units): Draft {
  return {
    nickname: p?.nickname ?? '',
    age: p?.age ?? 25,
    sex: p?.sex ?? null,
    units,
    heightCm: p?.heightCm ?? 170,
    weightKg: p?.weightKg ?? 70,
    experience: p?.experience ?? null,
    goal: p?.goal ?? null,
    days: p?.daysPerWeek ?? null,
    minutes: p?.sessionMinutes ?? null,
    equipment: p?.equipment ?? null,
    extras: p?.extras ?? ['bench'],
    hurt: p ? (p.injuries.length > 0 ? 'yes' : 'no') : null,
    injuries: p?.injuries ?? [],
    answers: {},
    noneApply: false,
    cleared: p?.health.clearedAt != null,
  }
}

export function Onboarding({ editing = false }: { editing?: boolean }) {
  const app = useApp()
  const toast = useToast()
  const [d, setD] = useState<Draft>(() => draftFrom(app.profile, app.settings.units))
  const [step, setStep] = useState<Step>(editing ? 'name' : 'welcome')
  // Which way the last step change went: the next question slides in from that side (look only).
  const [dir, setDir] = useState<1 | -1>(1)
  // Forward steps so far: the heart mark beats once for each (look only).
  const [beats, setBeats] = useState(0)
  // Each step replaces the screen under the finger (single-choice steps advance by themselves):
  // the next question must not be answered by the second touch of this one's tap.
  // Not on mount: the first step replaces nothing (arming then ate the first tap on Welcome).
  const lastStep = useRef(step)
  useEffect(() => {
    if (lastStep.current === step) return
    lastStep.current = step
    armGhostGuard()
  }, [step])
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Draft>) => {
    setD((prev) => ({ ...prev, ...patch }))
  }
  const index = STEPS.indexOf(step)
  // Pending auto-advance: cancelled by Back, by a manual "Aage chalo", and on every step change.
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current)
    },
    [step],
  )
  const go = (delta: 1 | -1) => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    advanceTimer.current = null
    const next = STEPS[index + delta]
    if (next) {
      haptic('tap')
      setDir(delta)
      if (delta === 1) setBeats((b) => b + 1)
      setStep(next)
      window.scrollTo(0, 0)
    }
  }

  const yes = (id: QId) => d.answers[id] === true
  const anyYes = SCREEN.some((q) => yes(q.id))
  const locked = yes('q2') || yes('q3')

  async function finish() {
    if (!d.sex || !d.experience || !d.goal || !d.days || !d.minutes || !d.equipment) return
    setBusy(true)
    const now = Date.now()
    const profile: Profile = {
      nickname: cleanNickname(d.nickname),
      age: d.age,
      sex: d.sex,
      heightCm: d.heightCm,
      weightKg: d.weightKg,
      experience: d.experience,
      goal: d.goal,
      daysPerWeek: d.days,
      sessionMinutes: d.minutes,
      equipment: d.equipment,
      extras: d.equipment === 'gym' ? [] : d.extras,
      injuries: d.hurt === 'yes' ? d.injuries : [],
      health: {
        clearanceAdvised: SCREEN.slice(0, 8).some((q) => yes(q.id)),
        locked,
        pregnant: yes('q9'),
        unwell: yes('q10'),
        clearedAt: anyYes && d.cleared ? now : null,
        screenedAt: now,
      },
      createdAt: app.profile?.createdAt ?? now,
    }
    try {
      // The plan first: if it fails, nothing (not even the units) has changed.
      await rebuildPlan(profile)
    } catch (e) {
      // The plan was not saved: say so and let them press again, not a stuck spinner.
      setBusy(false)
      toast(`Plan save nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
      return
    }
    try {
      await updateSettings({ units: d.units })
    } catch (e) {
      // The plan is saved; only the display units are not. Say exactly that, then carry on.
      toast(
        `Plan saved, but the units could not be (${reasonOf(e)}). Change them in More.`,
        'plain',
      )
    }
    void requestPersistence()
    haptic('success')
    navigate(editing ? '/plan' : '/plan/ready', { replace: true })
  }

  const canNext: Record<Step, boolean> = {
    welcome: true,
    name: true,
    age: d.age >= MIN_AGE,
    sex: d.sex !== null,
    body: true,
    experience: d.experience !== null,
    goal: d.goal !== null,
    days: d.days !== null,
    minutes: d.minutes !== null,
    equipment: d.equipment !== null,
    injuries: d.hurt === 'no' || (d.hurt === 'yes' && d.injuries.length > 0),
    health: d.noneApply || anyYes,
  }

  if (step === 'welcome')
    return (
      <Welcome
        onStart={() => {
          go(1)
        }}
      />
    )

  return (
    <main className={styles.flow} aria-label="Set up your plan">
      <div className={styles.top}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            if (index <= 1 && editing) navigate('/more')
            else go(-1)
          }}
          aria-label="Back"
        >
          <Icon name="back" />
        </button>
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={1}
          aria-valuemax={STEPS.length - 1}
          aria-valuenow={index}
        >
          <span
            className={styles.bar}
            style={{ transform: `scaleX(${String(index / (STEPS.length - 1))})` }}
          />
        </div>
        <span className={`${styles.count} num`}>
          {index}/{STEPS.length - 1}
        </span>
      </div>
      <HeartMark fill={index / (STEPS.length - 1)} beats={beats} />

      <div className={styles.body} key={step} data-dir={dir === 1 ? 'next' : 'back'}>
        <StepBody
          step={step}
          d={d}
          set={set}
          advance={() => {
            // One tap answers: single-choice steps move on by themselves.
            if (advanceTimer.current) clearTimeout(advanceTimer.current)
            advanceTimer.current = setTimeout(() => {
              advanceTimer.current = null
              go(1)
            }, 180)
          }}
        />
      </div>

      <div className={styles.dock}>
        {step === 'age' && d.age < MIN_AGE ? null : step === 'health' ? (
          <Button
            size="hero"
            block
            disabled={!canNext.health || busy}
            onClick={() => void finish()}
          >
            {busy ? 'Plan ban raha hai…' : editing ? 'Plan update karo' : 'Mera plan banao'}
          </Button>
        ) : (
          <>
            <Button
              size="hero"
              block
              disabled={!canNext[step]}
              onClick={() => {
                go(1)
              }}
            >
              Aage chalo
            </Button>
            {step === 'name' || step === 'body' ? (
              <Button
                variant="ghost"
                block
                onClick={() => {
                  if (step === 'body') set({ heightCm: null, weightKg: null })
                  go(1)
                }}
              >
                Skip
              </Button>
            ) : null}
          </>
        )}
      </div>
    </main>
  )
}

/** The welcome's mark (public/icon.svg): the heart, and the dumbbell across it. */
const MARK_HEART =
  'M256 440 104 292c-58-56-60-146-2-190 52-40 118-24 154 32 36-56 102-72 154-32 58 44 56 134-2 190Z'

function MarkBars() {
  return (
    <g fill="var(--bg)">
      <rect x="150" y="231" width="212" height="22" rx="6" />
      <rect x="164" y="190" width="30" height="104" rx="8" />
      <rect x="134" y="208" width="22" height="68" rx="7" />
      <rect x="318" y="190" width="30" height="104" rx="8" />
      <rect x="356" y="208" width="22" height="68" rx="7" />
    </g>
  )
}

/**
 * The mark's waterline (y in its 64 px box) at 0, 10 %, … 100 % of its heart's area filled from
 * the tip, measured from the clip path in Onboarding.module.css (`.heartLiquid`), the same way
 * as the Rishta heart's table (heartFill.ts). The liquid's box runs from y 9 to y 55.
 */
const MARK_LINE = [55, 43, 38, 34.2, 30.8, 27.7, 24.6, 21.6, 18.5, 15.2, 10] as const
const MARK_BOTTOM = 55
const MARK_SPAN = 46

/**
 * How far up its box the liquid stands for a share of the heart's area. The heart fills by area,
 * like the Rishta heart (ADR-027): the tip is narrow, so a linear height made step 1 of 11 look
 * empty. Full lifts it clear of the lobes.
 */
function liquidScale(area: number): number {
  if (area >= 1) return 1
  return (MARK_BOTTOM - lineAt(MARK_LINE, area)) / MARK_SPAN
}

/**
 * The welcome's heart mark, pinned under the progress bar: it fills from the tip with every
 * answer (step / 11) and beats once, lub-dub, on every step forward. Decorative: the progress
 * bar says the same in words.
 */
function HeartMark({ fill, beats }: { fill: number; beats: number }) {
  const f = Math.min(1, Math.max(0, fill))
  const level = liquidScale(f)
  return (
    <div
      className={styles.heartMark}
      data-fill={f.toFixed(3)}
      data-beat={beats === 0 ? undefined : beats % 2 ? 'a' : 'b'}
      aria-hidden="true"
    >
      <span className={styles.heartGlow} style={{ opacity: 0.25 + 0.75 * f }} />
      <span className={styles.heartBeat}>
        <svg className={styles.heartEmpty} viewBox="0 0 512 512" width="64" height="64">
          <path d={MARK_HEART} />
        </svg>
        <span className={styles.heartLiquid}>
          <span style={{ transform: `scaleY(${String(level)})` }} />
        </span>
        <svg className={styles.heartBars} viewBox="0 0 512 512" width="64" height="64">
          <MarkBars />
        </svg>
      </span>
    </div>
  )
}

/** One heartbeat on a monitor, flat either side. */
const PULSE = 'M0 30H118l8-9 8 18 10-34 11 42 8-17h11l6-5 6 5H320'

function Welcome({ onStart }: { onStart: () => void }) {
  const line = useCopyLine('onboarding_welcome')
  return (
    <main className={styles.welcome} aria-label="Welcome">
      {/* Pink and gold light drifting behind the mark (transform and opacity only). */}
      <div className={styles.aurora} aria-hidden="true">
        <span className={styles.auroraPink} />
        <span className={styles.auroraGold} />
        <span className={styles.auroraRose} />
      </div>
      <div className={styles.mark} aria-hidden="true">
        <span className={styles.markRing} />
        <span className={styles.markRing} />
        <svg className={styles.markHeart} viewBox="0 0 512 512" width="104" height="104">
          <path fill="var(--accent)" d={MARK_HEART} />
          <MarkBars />
        </svg>
      </div>
      <h1 className={styles.wordmark}>
        Fit<span>Aashiq</span>
      </h1>
      <p className={styles.tagline}>Dedication ka doosra naam.</p>
      <div className={styles.welcomeLine}>
        <LoveLine text={line} />
      </div>
      {/* A heartbeat trace: a dim line, and a bright window sweeping along it (two opposite
          translations, so only transforms move). Shown where the screen has room. */}
      <div className={styles.pulse} aria-hidden="true">
        <svg viewBox="0 0 320 48" preserveAspectRatio="none" className={styles.pulseDim}>
          <path d={PULSE} />
        </svg>
        <span className={styles.pulseWindow}>
          <svg viewBox="0 0 320 48" preserveAspectRatio="none" className={styles.pulseLit}>
            <path d={PULSE} />
          </svg>
        </span>
      </div>
      <ul className={styles.promises}>
        <li>
          <Icon name="lock" size={18} /> Your data stays on this phone. No account, no tracking.
        </li>
        <li>
          <Icon name="bolt" size={18} /> A real plan in about a minute. Works offline.
        </li>
      </ul>
      <div className={styles.welcomeDock}>
        <Button size="hero" block onClick={onStart}>
          Chalo, shuru karein
        </Button>
        <p className={styles.fine}>{SAFETY.notMedical}</p>
      </div>
    </main>
  )
}

function Question({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Each step is a new "page": move focus so screen readers announce the question.
    heading.current?.focus()
    document.title = `${title} · FitAashiq`
  }, [title])
  return (
    <>
      <h1 className={styles.q} ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
      <div className={styles.answer}>{children}</div>
    </>
  )
}

function StepBody({
  step,
  d,
  set,
  advance,
}: {
  step: Step
  d: Draft
  set: (p: Partial<Draft>) => void
  advance: () => void
}) {
  const stepLine = useCopyLine(
    step === 'goal' || step === 'days' ? 'onboarding_step' : null,
    {},
    step,
  )
  const injuryLine = useCopyLine(
    step === 'injuries' && d.hurt === 'yes' ? 'onboarding_injury' : null,
  )
  const [pad, setPad] = useState<null | 'age' | 'height' | 'weight'>(null)
  const metric = d.units === 'metric'
  // The nickname field rewrites its value (normalised, fitted): put the caret back where the
  // person was typing once React has written it, not at the end.
  const nameRef = useRef<HTMLInputElement>(null)
  const caretAt = useRef<number | null>(null)
  const beforeIme = useRef<string | null>(null)
  useLayoutEffect(() => {
    const el = nameRef.current
    const caret = caretAt.current
    caretAt.current = null
    // Only when it is not already there: every setSelectionRange starts a new undo step, so
    // calling it after each key made Ctrl+Z undo one letter at a time (pass 45).
    if (caret === null || !el || (el.selectionStart === caret && el.selectionEnd === caret)) return
    el.setSelectionRange(caret, caret)
  })
  const editName = (prev: string, el: HTMLInputElement) => {
    // The end of the selection: after a drop the browser selects the dropped text, so its start
    // is where the drop began, not where the new text ends. For typing the two are the same.
    const { value, caret } = fitNicknameEdit(prev, el.value, el.selectionEnd ?? el.value.length)
    // Nothing was rewritten: the browser's own caret or selection is right (after an undo it
    // reselects the restored text), so it is left alone.
    caretAt.current = value === el.value ? null : caret
    set({ nickname: value })
  }

  switch (step) {
    case 'welcome':
      return null
    case 'name':
      return (
        <Question
          title="Tumhe kya bulayein?"
          hint="Optional. Just for the app's love letters to you."
        >
          <label className={styles.field}>
            <span className="visually-hidden">Nickname</span>
            <input
              className={styles.input}
              value={d.nickname}
              autoComplete="nickname"
              placeholder="Nickname"
              enterKeyHint="next"
              ref={nameRef}
              onChange={(e) => {
                // Fitted as typed, so the field shows exactly what will be saved; left alone
                // mid-composition (rewriting an IME's text would break it), fitted at its end
                // against the text from before it began, so the commit is what gets trimmed.
                if ((e.nativeEvent as InputEvent).isComposing) set({ nickname: e.target.value })
                else editName(d.nickname, e.target)
              }}
              onCompositionStart={() => {
                beforeIme.current = d.nickname
              }}
              onCompositionEnd={(e) => {
                editName(beforeIme.current ?? d.nickname, e.currentTarget)
                beforeIme.current = null
              }}
              onKeyDown={(e) => {
                // The keyboard's "next" key moves on; Enter that confirms an IME composition
                // (Hindi, Marathi… keyboards) does not.
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) advance()
              }}
            />
          </label>
          {/* What the name is for, shown with it: a line the app really writes after a date. */}
          <figure className={styles.letter}>
            <figcaption className={styles.letterKicker}>
              Date ke baad, kuch aisa likhenge
            </figcaption>
            <blockquote className={styles.letterLine}>
              “{cleanNickname(d.nickname) || 'Aashiq'}, aaj ka din tumhara tha.”
            </blockquote>
          </figure>
        </Question>
      )
    case 'age':
      return (
        <Question
          title="Umar kitni hai?"
          hint="Under 18 and over 50 get safer defaults. Age is never shared."
        >
          <Stepper
            label="Age"
            display={String(d.age)}
            unit="years"
            onStep={(dir) => {
              set({ age: Math.min(100, Math.max(5, d.age + dir)) })
            }}
            onEdit={() => {
              setPad('age')
            }}
          />
          {d.age < MIN_AGE ? (
            <div className={styles.notice} role="alert">
              <h2>FitAashiq is for ages 13 and up.</h2>
              <p>
                Nothing has been saved. Play a sport, run around, climb things — and come back when
                you are 13.
              </p>
            </div>
          ) : d.age < 18 ? (
            <p className={styles.notice}>{SAFETY.youth}</p>
          ) : null}
          <Keypad
            open={pad === 'age'}
            title="Age"
            unit="years"
            initial={d.age}
            decimals={false}
            max={100}
            onClose={() => {
              setPad(null)
            }}
            onDone={(v) => {
              set({ age: Math.round(v) })
              setPad(null)
            }}
          />
        </Question>
      )
    case 'sex':
      return (
        <Question
          title="Sex?"
          hint="It doesn't change your training — the science is the same. It only helps our Hinglish get the grammar right."
        >
          <Choice
            label="Sex"
            look="card"
            value={d.sex}
            onChange={(sex) => {
              set({ sex })
              advance()
            }}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'unspecified', label: 'Prefer not to say' },
            ]}
          />
        </Question>
      )
    case 'body': {
      const ftIn = cmToFeetInches(d.heightCm ?? 170)
      return (
        <Question
          title="Height aur weight"
          hint="Optional. Used only for your body-weight trend. Never to judge you."
        >
          <Segmented
            label="Units"
            value={d.units}
            onChange={(units) => {
              set({ units })
            }}
            options={[
              { value: 'metric', label: 'kg · cm' },
              { value: 'imperial', label: 'lb · ft' },
            ]}
          />
          <p className={styles.label}>Height</p>
          <Stepper
            label="Height"
            display={
              metric
                ? String(Math.round(d.heightCm ?? 170))
                : `${String(ftIn.ft)}′${String(ftIn.inch)}″`
            }
            unit={metric ? 'cm' : 'ft · in'}
            onStep={(dir) => {
              const cm = d.heightCm ?? 170
              set({
                heightCm: Math.min(
                  250,
                  Math.max(100, metric ? cm + dir : feetInchesToCm(0, Math.round(cm / 2.54) + dir)),
                ),
              })
            }}
            onEdit={() => {
              setPad('height')
            }}
          />
          <p className={styles.label}>Weight</p>
          <Stepper
            label="Weight"
            display={String(toDisplayWeight(d.weightKg ?? 70, d.units))}
            unit={metric ? 'kg' : 'lb'}
            onStep={(dir) => {
              const shown = toDisplayWeight(d.weightKg ?? 70, d.units) + dir * (metric ? 0.5 : 1)
              set({ weightKg: Math.min(300, Math.max(25, fromDisplayWeight(shown, d.units))) })
            }}
            onEdit={() => {
              setPad('weight')
            }}
          />
          <Keypad
            open={pad === 'height'}
            title={metric ? 'Height (cm)' : 'Height (inches)'}
            unit={metric ? 'cm' : 'in'}
            initial={
              metric ? Math.round(d.heightCm ?? 170) : Math.round((d.heightCm ?? 170) / 2.54)
            }
            decimals={false}
            max={metric ? 250 : 99}
            onClose={() => {
              setPad(null)
            }}
            onDone={(v) => {
              const cm = metric ? v : v * 2.54
              if (cm >= 100 && cm <= 250) set({ heightCm: cm })
              setPad(null)
            }}
          />
          <Keypad
            open={pad === 'weight'}
            title="Weight"
            unit={metric ? 'kg' : 'lb'}
            initial={toDisplayWeight(d.weightKg ?? 70, d.units)}
            decimals
            max={metric ? 300 : 660}
            onClose={() => {
              setPad(null)
            }}
            onDone={(v) => {
              const kg = fromDisplayWeight(v, d.units)
              if (kg >= 25 && kg <= 300) set({ weightKg: kg })
              setPad(null)
            }}
          />
          <ul className={styles.vows}>
            <li>
              <Icon name="lock" size={18} /> Sirf is phone pe rehta hai. Kahin upload nahi.
            </li>
            <li>
              <Icon name="heart" size={18} /> Koi BMI nahi, koi lecture nahi. Bas tumhara trend.
            </li>
          </ul>
        </Question>
      )
    }
    case 'experience':
      return (
        <Question
          title="Gym se rishta kitna purana?"
          hint="Consistent training only. Joining and ghosting doesn't count."
        >
          <Choice
            label="Training experience"
            look="card"
            value={d.experience}
            onChange={(experience) => {
              set({ experience })
              advance()
            }}
            options={[
              { value: 'beginner', label: 'Naya pyaar', sub: 'Never trained, or under 6 months' },
              {
                value: 'intermediate',
                label: 'Steady relationship',
                sub: '6 months to 2 years, consistently',
              },
              { value: 'advanced', label: 'Purana aashiq', sub: '2+ years, I know my lifts' },
            ]}
          />
        </Question>
      )
    case 'goal':
      return (
        <Question title="Goal kya hai?">
          <LoveLine text={stepLine} />
          <Choice
            label="Goal"
            look="card"
            value={d.goal}
            onChange={(goal) => {
              set({ goal })
              advance()
            }}
            options={[
              { value: 'muscle', label: 'Build muscle', sub: 'Size and shape' },
              { value: 'strength', label: 'Get stronger', sub: 'Heavier squat, bench, deadlift' },
              { value: 'fat_loss', label: 'Lose fat', sub: 'Keep the muscle, lose the rest' },
              { value: 'recomp', label: 'Recomp', sub: 'A bit of both, slowly' },
              { value: 'general', label: 'General fitness', sub: 'Feel strong, move well' },
            ]}
          />
        </Question>
      )
    case 'days':
      return (
        <Question
          title="Hafte mein kitne din?"
          hint="3–4 days is the sweet spot for most people. Honest answer beats ambitious answer."
        >
          <LoveLine text={stepLine} />
          <Choice
            label="Days per week"
            value={d.days}
            onChange={(days) => {
              set({ days })
              advance()
            }}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({
              value: n,
              label: `${String(n)} ${n === 1 ? 'day' : 'days'}`,
            }))}
          />
        </Question>
      )
    case 'minutes':
      return (
        <Question
          title="Ek session kitna lamba?"
          hint="Including warm-up. We fit the plan to your time, not the other way round."
        >
          <Choice
            label="Session length"
            value={d.minutes}
            onChange={(minutes) => {
              set({ minutes })
              advance()
            }}
            options={([30, 45, 60, 75, 90] as const).map((n) => ({
              value: n,
              label: `${String(n)} min`,
            }))}
          />
        </Question>
      )
    case 'equipment':
      return (
        <Question title="Kahan train karoge?">
          <Choice
            label="Where you train"
            look="card"
            value={d.equipment}
            onChange={(equipment) => {
              set({ equipment })
              if (equipment === 'gym') advance()
            }}
            options={[
              { value: 'gym', label: 'Full gym', sub: 'Barbells, machines, cables' },
              {
                value: 'home',
                label: 'Home, with dumbbells',
                sub: 'Dumbbells plus whatever else you have',
              },
              { value: 'bodyweight', label: 'Bodyweight only', sub: 'Floor, wall, maybe a chair' },
            ]}
          />
          {d.equipment && d.equipment !== 'gym' ? (
            <>
              <p className={styles.label}>Anything else around?</p>
              <MultiChoice
                label="Extra equipment"
                values={d.extras}
                onChange={(extras) => {
                  set({ extras })
                }}
                options={[
                  { value: 'bench', label: 'Bench or sturdy chair' },
                  { value: 'pullup_bar', label: 'Pull-up bar' },
                  { value: 'band', label: 'Resistance bands' },
                  { value: 'kettlebell', label: 'Kettlebell' },
                  { value: 'dip_bars', label: 'Dip bars' },
                ]}
              />
            </>
          ) : null}
        </Question>
      )
    case 'injuries':
      return (
        <Question
          title="Koi dard ya chot?"
          hint="We steer your plan around it. Be honest — this one matters."
        >
          <Choice
            label="Any pain or injury"
            value={d.hurt}
            onChange={(hurt) => {
              set({ hurt })
              if (hurt === 'no') advance()
            }}
            options={[
              { value: 'no', label: 'Nahi, sab theek' },
              { value: 'yes', label: 'Haan, hai' },
            ]}
          />
          {d.hurt === 'yes' ? (
            <>
              <p className={styles.label}>Where?</p>
              <MultiChoice
                label="Injured areas"
                values={d.injuries}
                onChange={(injuries) => {
                  set({ injuries })
                }}
                options={[
                  { value: 'shoulder', label: 'Shoulder' },
                  { value: 'elbow', label: 'Elbow' },
                  { value: 'wrist', label: 'Wrist' },
                  { value: 'lower_back', label: 'Lower back' },
                  { value: 'hip', label: 'Hip' },
                  { value: 'knee', label: 'Knee' },
                  { value: 'ankle', label: 'Ankle' },
                  { value: 'neck', label: 'Neck' },
                ]}
              />
              <LoveLine text={injuryLine} />
              <p className={styles.notice}>{SAFETY.injury}</p>
            </>
          ) : null}
        </Question>
      )
    case 'health': {
      const anyYes = Object.values(d.answers).some(Boolean)
      const locked = d.answers.q2 === true || d.answers.q3 === true
      // Feeling unwell (q10) alone pauses the plan until "I'm better now": no doctor's clearance
      // and no light mode, so neither is promised (clearanceAdvised comes from q1–q8 only).
      const onlyUnwell =
        d.answers.q10 === true &&
        d.answers.q9 !== true &&
        !SCREEN.slice(0, 8).some((q) => d.answers[q.id] === true)
      return (
        <Question title="Sehat pehle" hint="Jo lagu ho, tick karo. Sirf result save hota hai.">
          <ul className={styles.checks}>
            {SCREEN.map((q) => (
              <li key={q.id}>
                <Toggle
                  label={q.text}
                  checked={d.answers[q.id] === true}
                  onChange={(on) => {
                    set({ noneApply: false, answers: { ...d.answers, [q.id]: on } })
                  }}
                />
              </li>
            ))}
          </ul>
          <Button
            variant={d.noneApply ? 'primary' : 'secondary'}
            size="lg"
            block
            aria-pressed={d.noneApply}
            onClick={() => {
              set({ noneApply: !d.noneApply, answers: {} })
            }}
          >
            {d.noneApply ? <Icon name="check" /> : null} None of these apply to me
          </Button>
          {onlyUnwell ? (
            <div className={styles.notice} role="status">
              <p>{SAFETY.unwell}</p>
            </div>
          ) : anyYes ? (
            <div className={styles.notice} role="status">
              <p>{locked ? SAFETY.locked : d.answers.q9 ? SAFETY.pregnancy : SAFETY.healthYes}</p>
              <Toggle
                label="A doctor has cleared me to exercise"
                hint={
                  locked || d.answers.q9
                    ? 'Your plan unlocks once this is on.'
                    : 'Turns off the extra-cautious mode.'
                }
                checked={d.cleared}
                onChange={(cleared) => {
                  set({ cleared })
                }}
              />
            </div>
          ) : null}
        </Question>
      )
    }
  }
}

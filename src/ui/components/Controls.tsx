import type { ReactNode } from 'react'
import { haptic } from '../../platform/haptics.ts'
import { Icon } from './Icon.tsx'
import styles from './Controls.module.css'

export interface Option<T> {
  value: T
  label: ReactNode
  sub?: ReactNode
}

/** Single choice as a radiogroup of chips or cards (one tap, big targets). */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  look = 'chip',
}: {
  label: string
  options: readonly Option<T>[]
  value: T | null
  onChange: (v: T) => void
  look?: 'chip' | 'card'
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={look === 'chip' ? styles.chips : undefined}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={look === 'chip' ? styles.chip : styles.card}
          onClick={() => {
            haptic('tap')
            onChange(o.value)
          }}
        >
          {look === 'card' ? (
            <>
              <span className={styles.cardText}>
                <span className={styles.cardTitle}>{o.label}</span>
                {o.sub ? <span className={styles.cardSub}>{o.sub}</span> : null}
              </span>
              {/* The radio's own mark: an empty ring that fills with a check when chosen. */}
              <span className={styles.cardMark} aria-hidden="true">
                <Icon name="check" size={16} />
              </span>
            </>
          ) : (
            o.label
          )}
        </button>
      ))}
    </div>
  )
}

/** Multiple choice as toggle chips. */
export function MultiChoice<T extends string>({
  label,
  options,
  values,
  onChange,
}: {
  label: string
  options: readonly Option<T>[]
  values: readonly T[]
  onChange: (v: T[]) => void
}) {
  return (
    <div role="group" aria-label={label} className={styles.chips}>
      {options.map((o) => {
        const on = values.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            className={styles.chip}
            onClick={() => {
              haptic('tap')
              onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])
            }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={styles.toggleRow}
      onClick={() => {
        haptic('tap')
        onChange(!checked)
      }}
    >
      <span className={styles.toggleText}>
        <span>{label}</span>
        {hint ? <span className={styles.toggleHint}>{hint}</span> : null}
      </span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
    </button>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.segmented}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={styles.segment}
          onClick={() => {
            onChange(o.value)
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Big ± stepper. Tapping the number opens the keypad for arbitrary values. */
export function Stepper({
  label,
  display,
  unit,
  spokenUnit = unit,
  onStep,
  onEdit,
  stepsOff = false,
  editOff = false,
}: {
  label: string
  display: string
  unit: string
  /** How a screen reader says the unit, when not as shown ("kg per hand" for "kg/haath"). */
  spokenUnit?: string
  onStep: (dir: 1 | -1) => void
  onEdit: () => void
  /** The ± buttons ignore taps for a moment (a layout that just moved): say so, and look it. */
  stepsOff?: boolean
  /** The number (the keypad) ignores taps for a moment: say so, and look it. */
  editOff?: boolean
}) {
  return (
    <div className={styles.stepper}>
      <button
        type="button"
        className={styles.stepBtn}
        aria-label={`Decrease ${label}`}
        aria-disabled={stepsOff || undefined}
        onClick={() => {
          if (stepsOff) return
          haptic('tap')
          onStep(-1)
        }}
      >
        <Icon name="minus" />
      </button>
      <button
        type="button"
        className={styles.stepValue}
        aria-label={`${label}: ${display} ${spokenUnit}. Tap to type`}
        aria-disabled={editOff || undefined}
        onClick={() => {
          if (!editOff) onEdit()
        }}
      >
        <span className={styles.stepNumber}>{display}</span>
        <span className={styles.stepUnit}>{unit}</span>
      </button>
      <button
        type="button"
        className={styles.stepBtn}
        aria-label={`Increase ${label}`}
        aria-disabled={stepsOff || undefined}
        onClick={() => {
          if (stepsOff) return
          haptic('tap')
          onStep(1)
        }}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}

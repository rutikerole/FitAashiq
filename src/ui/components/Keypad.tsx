import { useEffect, useRef, useState, type ReactNode } from 'react'
import { haptic } from '../../platform/haptics.ts'
import { Button } from './Button.tsx'
import { Icon } from './Icon.tsx'
import { Sheet } from './Sheet.tsx'
import { Spoken } from './Spoken.tsx'
import styles from './Keypad.module.css'

/**
 * In-app number pad (ADR-011): the OS keyboard never opens mid-workout, so it can't cover the
 * screen or switch decimal separators on some Indian OEM keyboards.
 */
export function Keypad({
  open,
  title,
  unit,
  spokenUnit,
  initial,
  decimals,
  max,
  onDone,
  onClose,
  extra,
}: {
  open: boolean
  title: string
  unit: string
  /** How a screen reader says the unit, when not as shown ("kg per hand" for "kg/haath"). */
  spokenUnit?: string
  initial: number | null
  decimals: boolean
  max: number
  onDone: (value: number) => void
  onClose: () => void
  extra?: ReactNode
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open ? (
        <Pad
          unit={unit}
          spokenUnit={spokenUnit ?? unit}
          initial={initial}
          decimals={decimals}
          max={max}
          onDone={onDone}
          extra={extra}
        />
      ) : null}
    </Sheet>
  )
}

function Pad({
  unit,
  spokenUnit,
  initial,
  decimals,
  max,
  onDone,
  extra,
}: {
  unit: string
  spokenUnit: string
  initial: number | null
  decimals: boolean
  max: number
  onDone: (value: number) => void
  extra?: ReactNode
}) {
  const [text, setText] = useState('')
  const shown = text === '' ? (initial === null ? '0' : String(initial)) : text
  const apply = (k: string) => {
    setText((t) => {
      if (k === '⌫') return t.slice(0, -1)
      if (k === '.') return !decimals || t.includes('.') ? t : `${t || '0'}.`
      const next = t === '0' ? k : t + k
      const [, frac = ''] = next.split('.')
      if (frac.length > 2 || Number(next) > max) return t
      return next
    })
  }
  const press = (k: string) => {
    haptic('tap')
    apply(k)
  }
  // A hardware keyboard types straight in: digits, a decimal point (or comma), Backspace, and
  // Enter for Done. Enter on one of the pad's own keys stays that key's press; anywhere else (the
  // sheet's close button gets focus when it opens) it is Done, so typed digits are never lost.
  // Esc still closes without saving.
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const k = /^[0-9]$/.test(e.key)
        ? e.key
        : e.key === '.' || e.key === ','
          ? '.'
          : e.key === 'Backspace' || e.key === 'Delete'
            ? '⌫'
            : null
      if (k !== null) {
        e.preventDefault()
        apply(k)
      } else if (
        e.key === 'Enter' &&
        !e.repeat &&
        !(e.target instanceof HTMLButtonElement && root.current?.contains(e.target))
      ) {
        e.preventDefault()
        onDone(Number(shown))
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  })
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', decimals ? '.' : '', '0', '⌫']
  return (
    <div ref={root}>
      <p className={styles.display} aria-live="polite">
        <span className={styles.value}>{shown}</span>
        <span className={styles.unit}>
          <Spoken shown={unit} spoken={spokenUnit} />
        </span>
      </p>
      <div className={styles.grid}>
        {keys.map((k, i) =>
          k === '' ? (
            <span key={`empty-${String(i)}`} />
          ) : (
            <button
              key={k}
              type="button"
              className={styles.key}
              aria-label={k === '⌫' ? 'Delete' : k === '.' ? 'Decimal point' : k}
              onClick={() => {
                press(k)
              }}
            >
              {k === '⌫' ? <Icon name="back" /> : k}
            </button>
          ),
        )}
      </div>
      {extra ? <div className={styles.extra}>{extra}</div> : null}
      <Button
        className={styles.done}
        size="lg"
        block
        onClick={() => {
          onDone(Number(shown))
        }}
      >
        Done
      </Button>
    </div>
  )
}

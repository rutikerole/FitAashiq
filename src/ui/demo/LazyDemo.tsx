import { lazy, Suspense, type ComponentType } from 'react'
import type { ExerciseDef } from '../../core/types.ts'
import { useReducedMotion } from '../../platform/motion.ts'

// The rig and its pose data load only when a demo is first shown (performance budget).
// If that fails (a window still running the old version after an update removed its chunks),
// the demo says so: it is never worth the error screen, or a reload in the middle of a workout.
interface DemoProps {
  exercise: ExerciseDef
  size?: number
  playing?: boolean
  decorative?: boolean
  /**
   * A play/pause control, drawn only next to a demo that really animates: not when the demo
   * could not load (it controlled nothing, pass 49), and not under reduced motion.
   */
  pause?: { onToggle: () => void; className?: string }
}

const ExerciseDemo = lazy<ComponentType<DemoProps>>(() =>
  import('./ExerciseDemo.tsx').then(
    (m) => ({
      default: function Loaded({ pause, ...props }: DemoProps) {
        const still = useReducedMotion()
        return (
          <>
            <m.ExerciseDemo {...props} />
            {pause && !still ? (
              <button type="button" className={pause.className} onClick={pause.onToggle}>
                {props.playing === false ? 'Play demo' : 'Pause demo'}
              </button>
            ) : null}
          </>
        )
      },
    }),
    () => ({ default: DemoUnavailable }),
  ),
)

function DemoUnavailable({ size = 200, decorative }: DemoProps) {
  if (decorative) return null
  return (
    <p role="note" style={{ width: size, margin: 0, textAlign: 'center' }}>
      Demo is not available right now. Reopen the app to load it.
    </p>
  )
}

export function Demo(props: DemoProps) {
  const size = props.size ?? 200
  return (
    <Suspense fallback={<div style={{ width: size, height: size }} aria-hidden="true" />}>
      <ExerciseDemo {...props} />
    </Suspense>
  )
}

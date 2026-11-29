import { lazy, Suspense, type ComponentType } from 'react'
import type { ExerciseDef } from '../../core/types.ts'

// The rig and its pose data load only when a demo is first shown (performance budget).
// If that fails (a window still running the old version after an update removed its chunks),
// the demo says so: it is never worth the error screen, or a reload in the middle of a workout.
interface DemoProps {
  exercise: ExerciseDef
  size?: number
  playing?: boolean
  decorative?: boolean
}

const ExerciseDemo = lazy<ComponentType<DemoProps>>(() =>
  import('./ExerciseDemo.tsx').then(
    (m) => ({ default: m.ExerciseDemo }),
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

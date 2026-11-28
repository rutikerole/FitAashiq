import { lazy, Suspense } from 'react'
import type { ExerciseDef } from '../../core/types.ts'

// The rig and its pose data load only when a demo is first shown (performance budget).
const ExerciseDemo = lazy(() =>
  import('./ExerciseDemo.tsx').then((m) => ({ default: m.ExerciseDemo })),
)

export function Demo(props: {
  exercise: ExerciseDef
  size?: number
  playing?: boolean
  decorative?: boolean
}) {
  const size = props.size ?? 200
  return (
    <Suspense fallback={<div style={{ width: size, height: size }} aria-hidden="true" />}>
      <ExerciseDemo {...props} />
    </Suspense>
  )
}

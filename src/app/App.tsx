import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useMemo, type ReactNode } from 'react'
import { planBlocker } from '../core/engine/context.ts'
import { db, DEFAULT_SETTINGS } from '../db/db.ts'
import { getActiveSession, getProfile, getSettings } from '../db/repo.ts'
import { Blocked } from '../modules/gym/screens/Blocked.tsx'
import { Home } from '../modules/gym/screens/Home.tsx'
import { setHapticsEnabled } from '../platform/haptics.ts'
import { useUpdate } from '../platform/pwaStore.ts'
import { setSoundEnabled } from '../platform/sound.ts'
import { Button } from '../ui/components/Button.tsx'
import { TabBar } from '../ui/components/TabBar.tsx'
import { ToastProvider } from '../ui/components/Toast.tsx'
import { AppContext, useApp, type AppData } from './context.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import styles from './App.module.css'
import { match, navigate, usePath } from './router.ts'

// Screens off the hot path load on demand (performance budget, RESEARCH §F.8).
const Onboarding = lazy(() =>
  import('../modules/gym/screens/Onboarding.tsx').then((m) => ({ default: m.Onboarding })),
)
const PlanReady = lazy(() =>
  import('../modules/gym/screens/PlanReady.tsx').then((m) => ({ default: m.PlanReady })),
)
const Why = lazy(() => import('../modules/gym/screens/Why.tsx').then((m) => ({ default: m.Why })))
const Summary = lazy(() =>
  import('../modules/gym/screens/Summary.tsx').then((m) => ({ default: m.Summary })),
)
const Progress = lazy(() =>
  import('../modules/gym/screens/Progress.tsx').then((m) => ({ default: m.Progress })),
)
const ExerciseDetail = lazy(() =>
  import('../modules/gym/screens/ExerciseDetail.tsx').then((m) => ({ default: m.ExerciseDetail })),
)
const PlanScreen = lazy(() =>
  import('../modules/gym/screens/Plan.tsx').then((m) => ({ default: m.PlanScreen })),
)
const Workout = lazy(() =>
  import('../modules/gym/screens/Workout.tsx').then((m) => ({ default: m.Workout })),
)
const More = lazy(() =>
  import('../modules/gym/screens/More.tsx').then((m) => ({ default: m.More })),
)

export function App() {
  const data = useLiveQuery(async (): Promise<AppData> => {
    const [profile, settings, active] = await Promise.all([
      getProfile(),
      getSettings(),
      getActiveSession(),
    ])
    const plan = settings.activePlanId ? await db.plans.get(settings.activePlanId) : undefined
    return { loaded: true, profile, settings, plan, active }
  }, [])
  const value = useMemo<AppData>(
    () =>
      data ?? {
        loaded: false,
        profile: undefined,
        settings: DEFAULT_SETTINGS,
        plan: undefined,
        active: undefined,
      },
    [data],
  )

  const { haptics, sound, motion } = value.settings
  useEffect(() => {
    setHapticsEnabled(haptics)
    setSoundEnabled(sound)
    if (motion === 'system') delete document.documentElement.dataset.motion
    else document.documentElement.dataset.motion = motion
  }, [haptics, sound, motion])

  return (
    <ErrorBoundary>
      <AppContext value={value}>
        <ToastProvider>
          {value.loaded ? <Routes /> : <div className={styles.splash} aria-busy="true" />}
        </ToastProvider>
      </AppContext>
    </ErrorBoundary>
  )
}

function Routes() {
  const path = usePath()
  const { profile, plan, active } = useApp()
  const update = useUpdate()

  if (!profile || !plan)
    return (
      <Lazy>
        <Onboarding />
      </Lazy>
    )

  const blocker = planBlocker(profile)
  let screen: ReactNode
  let tabs = true
  let params: Record<string, string> | null
  if (path === '/onboarding') {
    screen = <Onboarding editing />
    tabs = false
  } else if (path === '/more') screen = <More />
  else if (blocker) screen = <Blocked reason={blocker} />
  else if (path === '/workout') {
    screen = active ? <Workout session={active} /> : <WaitForWorkout />
    tabs = false
  } else if ((params = match('/summary/:id', path))) {
    screen = <Summary id={params.id ?? ''} />
    tabs = false
  } else if (path === '/plan/ready') {
    screen = <PlanReady />
    tabs = false
  } else if (path === '/plan/why') screen = <Why />
  else if (path === '/plan') screen = <PlanScreen />
  else if ((params = match('/progress/exercise/:id', path)))
    screen = <ExerciseDetail id={params.id ?? ''} />
  else if ((params = match('/progress/session/:id', path)))
    screen = <Summary id={params.id ?? ''} review />
  else if (path === '/progress') screen = <Progress />
  else screen = <Home />

  return (
    <>
      <Lazy>{screen}</Lazy>
      {update && !active ? (
        <div className={styles.update} role="status">
          <span>Naya version ready hai.</span>
          <Button size="md" onClick={update}>
            Update
          </Button>
        </div>
      ) : null}
      {tabs ? <TabBar path={path} /> : null}
    </>
  )
}

/**
 * Live queries update a beat after a write, so /workout can render before the new session is
 * visible. Redirect home only if the database really has no active workout.
 */
function WaitForWorkout() {
  useEffect(() => {
    void getActiveSession().then((s) => {
      if (!s) navigate('/', { replace: true })
    })
  }, [])
  return <div className={styles.splash} aria-busy="true" />
}

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className={styles.splash} aria-busy="true" />}>{children}</Suspense>
  )
}

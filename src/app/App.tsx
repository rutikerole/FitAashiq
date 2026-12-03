import { useLiveQuery } from 'dexie-react-hooks'
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type ComponentType,
  type ReactNode,
} from 'react'
import { planBlocker } from '../core/engine/context.ts'
import { db, DEFAULT_SETTINGS } from '../db/db.ts'
import {
  getActiveSession,
  getProfile,
  getSettings,
  justFinished,
  resumePendingAdvance,
} from '../db/repo.ts'
import { Blocked } from '../modules/gym/screens/Blocked.tsx'
import { Home } from '../modules/gym/screens/Home.tsx'
import { armGhostGuard } from '../platform/ghostGuard.ts'
import { setHapticsEnabled } from '../platform/haptics.ts'
import {
  clearPendingReload,
  requestReload,
  reloadPage,
  useReloadPending,
  useUpdate,
} from '../platform/pwaStore.ts'
import { setSoundEnabled } from '../platform/sound.ts'
import { Button } from '../ui/components/Button.tsx'
import { TabBar } from '../ui/components/TabBar.tsx'
import { ToastProvider } from '../ui/components/Toast.tsx'
import { AppContext, useApp, type AppData } from './context.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import styles from './App.module.css'
import { currentEntrance, entranceDone, match, navigate, screenOf, usePath } from './router.ts'

// Screens off the hot path load on demand (performance budget, RESEARCH §F.8).
const RELOADED = 'fa-reloaded'

/**
 * Offline before the app was ever installed (no service worker yet), a reload only shows the
 * browser's offline page. Asked when a reload is decided and again when it would run (pass 58:
 * signal lost in between, a gym basement).
 */
function canReloadNow(): boolean {
  const installed =
    typeof navigator.serviceWorker === 'object' && navigator.serviceWorker.controller !== null
  return navigator.onLine || installed
}

/**
 * A lazily loaded screen. After an app update a tab still running the old code finds its chunks
 * gone: it reloads once onto the new version, but never during a workout (pass 49: leaving the
 * workout for Progress reloaded the page). Then the screen says so instead, and a reload is
 * marked pending, which Routes does once no workout or onboarding is in progress. "During a workout" is asked of the database at that moment, not of
 * a flag an effect may not have set yet (pass 52).
 *
 * `isWorkout`: the workout screen's own code. Nothing of the workout lives in this tab before it
 * loads (every set is in the database), so a reload loses nothing, and it is the only way on: a
 * waiting screen there would leave the person stuck (pass 52).
 */
function screen<P extends object>(
  load: () => Promise<ComponentType<P>>,
  { isWorkout = false }: { isWorkout?: boolean } = {},
) {
  return lazy(async (): Promise<{ default: ComponentType<P> }> => {
    try {
      const component = await load()
      sessionStorage.removeItem(RELOADED)
      return { default: component }
    } catch (err) {
      const reloadable = canReloadNow()
      const running = isWorkout
        ? false
        : (await getActiveSession().catch(() => undefined)) !== undefined
      if (running) {
        // This tab runs an old build: reload once the workout is over, wherever the person is
        // then (pass 51: after a discard they land on Home, which never noticed).
        if (reloadable) requestReload()
        return { default: NewVersionWaiting as ComponentType<P> }
      }
      if (!reloadable) throw err
      if (!sessionStorage.getItem(RELOADED)) {
        sessionStorage.setItem(RELOADED, '1')
        reloadPage()
      }
      throw err
    }
  })
}

function NewVersionWaiting() {
  // The reload itself is pending (requestReload) and done by Routes once no workout or
  // onboarding is in progress; until then this screen explains, and offers a manual Reload.
  const { active } = useApp()
  const pending = useReloadPending()
  return (
    <main className={styles.waiting} aria-labelledby="new-version">
      {/* Only when a reload is pending is there known to be a new version: otherwise the chunk
          most likely failed offline, before the app was installed (pass 59). */}
      <h1 id="new-version">
        {pending ? 'Naya version aa gaya hai' : 'Yeh screen abhi load nahi hui'}
      </h1>
      {active ? (
        <>
          <p>
            {pending
              ? 'This screen opens after your workout, on the new version. Your workout is safe.'
              : 'This screen can’t load right now (are you offline?). Your workout is safe; it opens once you reload, online.'}
          </p>
          <Button
            size="lg"
            block
            onClick={() => {
              navigate('/workout')
            }}
          >
            Workout pe wapas
          </Button>
        </>
      ) : (
        <>
          {/* After the workout, until the pending reload runs (a beat later, or after editing
              details), or offline before install when none is pending: the person can reload. */}
          <p>
            {pending
              ? 'Reload to open this screen on the new version. Everything you logged is saved.'
              : 'Reload to open this screen, once you are online. Everything you logged is saved.'}
          </p>
          <Button
            size="lg"
            block
            onClick={() => {
              sessionStorage.removeItem(RELOADED)
              reloadPage()
            }}
          >
            Reload
          </Button>
        </>
      )}
    </main>
  )
}

const Onboarding = screen(() =>
  import('../modules/gym/screens/Onboarding.tsx').then((m) => m.Onboarding),
)
const PlanReady = screen(() =>
  import('../modules/gym/screens/PlanReady.tsx').then((m) => m.PlanReady),
)
const Why = screen(() => import('../modules/gym/screens/Why.tsx').then((m) => m.Why))
const Summary = screen(() => import('../modules/gym/screens/Summary.tsx').then((m) => m.Summary))
const Progress = screen(() => import('../modules/gym/screens/Progress.tsx').then((m) => m.Progress))
const ExerciseDetail = screen(() =>
  import('../modules/gym/screens/ExerciseDetail.tsx').then((m) => m.ExerciseDetail),
)
const PlanScreen = screen(() => import('../modules/gym/screens/Plan.tsx').then((m) => m.PlanScreen))
const Workout = screen(() => import('../modules/gym/screens/Workout.tsx').then((m) => m.Workout), {
  isWorkout: true,
})
const More = screen(() => import('../modules/gym/screens/More.tsx').then((m) => m.More))
const Yaadein = screen(() => import('../modules/gym/screens/Yaadein.tsx').then((m) => m.Yaadein))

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

  // A kill between "workout saved" and "plan moved on" must not cost a block's volume raise.
  useEffect(() => {
    void resumePendingAdvance().catch(() => {
      // Retried on the next launch; nothing the person can do about it now.
    })
  }, [])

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
  const reloadPending = useReloadPending()
  // A new version took over in another window: reload onto it, but not during a workout, nor
  // in the middle of onboarding, whose answers are only saved at the end (pass 53).
  const onboarding = !profile || !plan || path === '/onboarding'
  useEffect(() => {
    if (!reloadPending || active || onboarding) return
    // A beat later, not at once: the moment onboarding saves its plan, its own last steps (the
    // units, the move to the plan screen) are still running (pass 54).
    let ready = false
    const go = () => {
      if (!ready) return
      if (!canReloadNow()) return // offline before install: wait for the connection
      clearPendingReload()
      reloadPage()
    }
    const t = setTimeout(() => {
      ready = true
      go()
    }, 1000)
    window.addEventListener('online', go)
    return () => {
      clearTimeout(t)
      window.removeEventListener('online', go)
    }
  }, [reloadPending, active, onboarding])
  // Compared with the previous screen, not run on mount: the first screen of a launch replaces
  // nothing under a finger, and arming then ate the first tap on Welcome (it renders after the
  // data loads, inside the window). StrictMode-safe, like Sheet's stepKey.
  // A cleared safety screen gives way to the next one (or to Home) on the same path: that too is
  // a new screen under the finger ("I'm better now" sits where "A doctor has cleared me" was).
  const blocker = profile ? planBlocker(profile) : null
  const routeState = {
    setUp: profile !== undefined && plan !== undefined,
    blocked: blocker !== null,
  }
  const title = screenOf(path, routeState).title
  // The first plan replaces onboarding on the same path, too.
  const screenKey = `${path}|${active?.id ?? ''}|${blocker ?? ''}|${plan ? 'plan' : ''}`
  const lastScreen = useRef(screenKey)
  useEffect(() => {
    // A new screen is under the finger: a double tap's second touch must not press it.
    if (lastScreen.current !== screenKey) {
      lastScreen.current = screenKey
      armGhostGuard()
    }
    // Every route is a new page for assistive tech: name it and move focus to its heading.
    document.title = `${title} · FitAashiq`
    // Lazy screens may still be loading, and the first heading found can be the outgoing
    // screen's. So: focus the first heading found, then for a short while re-focus the current
    // heading whenever focus has fallen to <body> (never taking focus from anything else).
    // Never take focus from something the person has moved to since the screen changed: only
    // from where it was then (the button that navigated) or from <body>.
    let tries = 0
    let focusedOnce = false
    const startedOn = document.activeElement
    const t = setInterval(() => {
      tries += 1
      const h1 = document.querySelector<HTMLElement>('main h1, h1')
      const active = document.activeElement
      const lost = active === null || active === document.body
      if (h1 && active !== h1 && (lost || (!focusedOnce && active === startedOn))) {
        h1.tabIndex = -1
        h1.focus({ preventScroll: true })
        focusedOnce = true
      }
      if (tries >= 15) clearInterval(t)
    }, 100)
    return () => {
      clearInterval(t)
    }
    // A resumed workout replaces the screen without a new path: treat it as a new page too.
  }, [path, active?.id, screenKey, title])

  if (!profile || !plan)
    return (
      <Lazy>
        <Onboarding />
      </Lazy>
    )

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
  else if (path === '/yaadein') screen = <Yaadein />
  else screen = <Home />

  // The incoming screen slides in (ADR-031): a fresh wrapper per navigation, marked with how it
  // arrived. It is the live screen from its first frame; only transform and opacity move.
  const entrance = currentEntrance()
  return (
    <>
      <div
        key={entrance.seq}
        className="stage"
        data-nav={entrance.kind ?? undefined}
        ref={watchEntrance}
      >
        <Lazy>{screen}</Lazy>
      </div>
      {/* Not offered where it would be deferred anyway: a tap that does nothing reads as broken. */}
      {update && !active && !onboarding ? (
        <div className={styles.update} role="status">
          <span>Naya version ready hai.</span>
          <Button size="md" onClick={update}>
            Update
          </Button>
        </div>
      ) : null}
      {tabs ? <TabBar current={screenOf(path, routeState).tab} /> : null}
    </>
  )
}

/**
 * When the entrance is over (or cut short), unmark the wrapper without re-rendering: no transform
 * may outlive it, since it would make the wrapper the frame of the workout's fixed dock.
 */
function watchEntrance(el: HTMLDivElement | null) {
  if (!el) return
  const { seq } = currentEntrance()
  const settle = (e: AnimationEvent) => {
    if (e.target !== el) return // a screen's own animation, bubbling up
    el.removeAttribute('data-nav')
    entranceDone(seq) // not a newer navigation's, should it already have started
  }
  el.addEventListener('animationend', settle)
  el.addEventListener('animationcancel', settle)
  return () => {
    el.removeEventListener('animationend', settle)
    el.removeEventListener('animationcancel', settle)
  }
}

/**
 * Live queries update a beat after a write, so /workout can render before the new session is
 * visible. Redirect home only if the database really has no active workout.
 */
function WaitForWorkout() {
  useEffect(() => {
    void (async () => {
      if (await getActiveSession()) return
      // Just finished: the finish button is on its way to the summary (after the plan update),
      // and so is this. Racing it to Home would drop the person's summary.
      const done = await justFinished()
      navigate(done ? `/summary/${done.id}` : '/', { replace: true })
    })()
  }, [])
  return <div className={styles.splash} aria-busy="true" />
}

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className={styles.splash} aria-busy="true" />}>{children}</Suspense>
  )
}

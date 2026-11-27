import { Component, type ReactNode } from 'react'
import styles from './ErrorBoundary.module.css'

/** Last line of defence: never a blank screen. Data is safe in IndexedDB either way. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className={styles.box}>
        <h1>Kuch gadbad ho gayi.</h1>
        <p>Your workouts are saved on this phone. Reload to carry on.</p>
        <button
          type="button"
          className={styles.btn}
          onClick={() => {
            window.location.reload()
          }}
        >
          Reload
        </button>
        <button
          type="button"
          className={styles.ghost}
          onClick={() => {
            // Escape hatch to Settings → Export / Delete, even if the home screen keeps failing.
            window.location.hash = '/more'
            this.setState({ failed: false })
          }}
        >
          Go to settings & data
        </button>
      </main>
    )
  }
}

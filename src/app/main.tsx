import '../ui/tokens.css'
import '../ui/base.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { installGhostGuard } from '../platform/ghostGuard.ts'
import { installAudioUnlock } from '../platform/sound.ts'
import { db } from '../db/db.ts'
import { announceUpdate, requestReload } from '../platform/pwaStore.ts'
import { App } from './App.tsx'
import { reloadOnTakeover, reloadOnUpgrade } from './upgrades.ts'

// Prompt-to-update (ADR-016): a new version waits until the user taps "Update", so a workout
// is never reloaded mid-set.
const updateSW = registerSW({
  onNeedRefresh() {
    announceUpdate(() => {
      void updateSW(true)
    })
  },
  // Instead of the plugin reloading every open window at once (one may be mid-workout).
  onNeedReload: requestReload,
})

reloadOnUpgrade(db)
reloadOnTakeover()

installGhostGuard()
installAudioUnlock()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

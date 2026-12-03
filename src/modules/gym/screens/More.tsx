import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { savageAllowed } from '../../../app/useCopy.ts'
import { armGhostGuard } from '../../../platform/ghostGuard.ts'
import { createTapGuard } from '../../../platform/tapGuard.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyPicker } from '../../../app/useCopy.ts'
import {
  backupFileName,
  exportChecked,
  importBackup,
  MAX_BACKUP_BYTES,
} from '../../../db/backup.ts'
import { deleteAllData, rebuildPlan, updateSettings } from '../../../db/repo.ts'
import { MODULES } from '../../registry.ts'
import { speak, useVoiceState } from '../../../platform/speech.ts'
import { downloadText, isPersisted, requestPersistence } from '../../../platform/storage.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Choice, Segmented, Toggle } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Header, Kicker, Screen, Section } from '../../../ui/components/Layout.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { SAFETY } from '../safety.ts'
import { LiquidHeart } from '../components/rishta/LiquidHeart.tsx'
import { useHistory } from '../components/rishta/useHistory.ts'
import { useNow, useStats } from '../hooks.ts'
import styles from './More.module.css'
import { streakGoalFor } from '../../../core/stats/streak.ts'

const EXPORT_REPEAT_MS = 1500
/** A backup older than this is worth renewing: the profile card asks for a new one. */
const BACKUP_STALE_MS = 30 * 86_400_000
const soon = MODULES.filter((m) => m.status === 'locked')

export function More() {
  const { settings, profile, plan, active } = useApp()
  const toast = useToast()
  const pick = useCopyPicker()
  const file = useRef<HTMLInputElement>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [confirm, setConfirm] = useState<null | 'delete' | { text: string; size: number }>(null)
  const [busy, setBusy] = useState(false)
  // Each tap on the coming-soon line tells about the next app in turn.
  const nextSoon = useRef(0)
  useEffect(() => {
    void isPersisted().then(setPersisted)
  }, [])
  const minor = (profile?.age ?? 18) < 18
  const savageHeld = !minor && profile !== undefined && !savageAllowed(true, profile)
  const needsClearance =
    profile !== undefined && profile.health.clearanceAdvised && profile.health.clearedAt === null

  // A double tap downloads one file: the first export can finish before the second touch, so
  // in-flight checking isn't enough. A repeat within EXPORT_REPEAT_MS is ignored.
  const [exportGuard] = useState(() => createTapGuard(EXPORT_REPEAT_MS))
  const exporting = useRef(false)
  async function doExport() {
    // Not while one is running (slow phones), nor right after one succeeded; a failed check
    // can be retried at once.
    if (exporting.current || exportGuard.active()) return
    exporting.current = true
    try {
      if (await exportNow()) exportGuard.arm(() => undefined)
    } finally {
      exporting.current = false
    }
  }
  async function exportNow() {
    let checked: Awaited<ReturnType<typeof exportChecked>>
    try {
      checked = await exportChecked()
    } catch (e) {
      // E.g. the app updated in another tab and this tab's code can no longer load the checker.
      toast(`Backup nahi bana (${reasonOf(e)}). Page reload karke phir try karo.`, 'plain')
      return false
    }
    if (!checked.ok) {
      // Never hand over a backup that this app could not restore.
      toast('Backup check failed, so nothing was saved. Please report this.', 'plain')
      return false
    }
    downloadText(backupFileName(), JSON.stringify(checked.data))
    try {
      await updateSettings({ lastBackupAt: Date.now() })
    } catch (e) {
      toast(`Backup saved, but its date could not be recorded (${reasonOf(e)}).`, 'plain')
      return true
    }
    toast('Backup saved. It contains health info: keep it private.', 'plain')
    return true
  }

  return (
    <Screen label="More">
      <Header title="More" />

      <ProfileCard
        nickname={profile?.nickname ?? ''}
        lastBackupAt={settings.lastBackupAt ?? null}
        onBackup={() => void doExport()}
      />

      <Section title="Settings">
        <Card className={styles.settings}>
          <Kicker>Units</Kicker>
          <Segmented
            label="Units"
            value={settings.units}
            onChange={(units) => void updateSettings({ units })}
            options={[
              { value: 'metric', label: 'kg · cm' },
              { value: 'imperial', label: 'lb · ft' },
            ]}
          />
          <Toggle
            label="Savage mode"
            hint={
              minor
                ? 'Available from 18. The playful version is still pretty funny.'
                : savageHeld
                  ? 'Paused while your health answers keep the plan gentle. No roasts till then.'
                  : 'Bahaanon ki roast thodi tez. Tumhari izzat poori.'
            }
            // Shows what really happens: roasts are off for under-18s and while health keeps the
            // plan gentle, so the switch says so instead of sitting "on" and doing nothing.
            checked={settings.savage && !minor && !savageHeld}
            disabled={minor || savageHeld}
            onChange={(savage) => void updateSettings({ savage })}
          />
          <Toggle
            label="Vibration"
            hint="On Android. iPhones don’t allow it for web apps."
            checked={settings.haptics}
            onChange={(haptics) => void updateSettings({ haptics })}
          />
          <Toggle
            label="Rest-timer chime"
            checked={settings.sound}
            onChange={(sound) => void updateSettings({ sound })}
          />
          <VoiceCoach on={settings.voice === true} name={profile?.nickname ?? ''} />
          <Kicker>Motion</Kicker>
          <Segmented
            label="Motion"
            value={settings.motion}
            onChange={(motion) => void updateSettings({ motion })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'reduced', label: 'Reduced' },
              { value: 'full', label: 'Full' },
            ]}
          />
          {plan ? (
            <>
              <Kicker>Weekly streak goal</Kicker>
              <Choice
                label="Sessions per week for the streak"
                value={streakGoalFor(settings.streakGoal, plan.daysPerWeek)}
                onChange={(n) =>
                  void updateSettings({ streakGoal: n === plan.daysPerWeek ? null : n })
                }
                options={Array.from({ length: plan.daysPerWeek }, (_, i) => ({
                  value: i + 1,
                  label: String(i + 1),
                }))}
              />
            </>
          ) : null}
        </Card>
      </Section>

      <Section title="Health">
        <Card className={styles.settings}>
          {needsClearance ? (
            <>
              <p className={styles.text}>
                Your plan is in light-start mode because of your health answers.
              </p>
              <Button
                variant="secondary"
                block
                disabled={active !== undefined || busy}
                onClick={() => {
                  if (busy) return // a double tap rebuilds once
                  setBusy(true)
                  void rebuildPlan({
                    ...profile,
                    health: { ...profile.health, clearedAt: Date.now() },
                  }).then(
                    () => {
                      setBusy(false)
                      // This block folds away and "Update my details" moves up under the finger.
                      armGhostGuard()
                      toast('Noted. Plan updated to normal intensity.', 'plain')
                    },
                    (e: unknown) => {
                      setBusy(false)
                      toast(`Plan update nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
                    },
                  )
                }}
              >
                A doctor has cleared me to exercise
              </Button>
            </>
          ) : null}
          <Button
            variant="secondary"
            block
            disabled={active !== undefined}
            onClick={() => {
              navigate('/onboarding')
            }}
          >
            Update details & health check
          </Button>
          {active ? <p className={styles.fine}>Finish your current workout first.</p> : null}
          <p className={styles.fine}>{SAFETY.notMedicalFull}</p>
        </Card>
      </Section>

      <Section title="Tumhara data">
        <Card className={styles.settings}>
          <p className={styles.text}>{SAFETY.privacy}</p>
          <p className={styles.fine}>
            Storage:{' '}
            {persisted === null
              ? 'checking…'
              : persisted
                ? 'protected from automatic clean-up'
                : 'the browser may clear it if space runs low'}
            {settings.lastBackupAt
              ? ` · last backup ${new Date(settings.lastBackupAt).toLocaleDateString('en-IN')}`
              : ' · no backup yet'}
          </p>
          {persisted === false ? (
            <Button variant="ghost" onClick={() => void requestPersistence().then(setPersisted)}>
              Ask the browser to keep my data
            </Button>
          ) : null}
          <div className={styles.row}>
            <Button variant="secondary" onClick={() => void doExport()}>
              <Icon name="download" size={18} /> Export
            </Button>
            <Button
              variant="secondary"
              // Import replaces everything, including a workout in progress: finish it first.
              disabled={active !== undefined}
              onClick={() => file.current?.click()}
            >
              <Icon name="upload" size={18} /> Import
            </Button>
          </div>
          {active ? (
            <p className={styles.fine}>Finish or discard your current workout before importing.</p>
          ) : null}
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="Choose a FitAashiq backup file"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (f.size > MAX_BACKUP_BYTES) {
                toast('That file is too big to be a FitAashiq backup.', 'plain')
                return
              }
              void f.text().then(
                (text) => {
                  setConfirm({ text, size: f.size })
                },
                (err: unknown) => {
                  // E.g. a cloud file that isn't on the phone. Nothing was read or changed.
                  toast(
                    `That file could not be read (${reasonOf(err)}). Nothing was changed.`,
                    'plain',
                  )
                },
              )
            }}
          />
          <Button
            variant="danger"
            block
            onClick={() => {
              setConfirm('delete')
            }}
          >
            <Icon name="trash" size={18} /> Delete all my data
          </Button>
        </Card>
      </Section>

      <Section title="About">
        <Card className={styles.settings}>
          <p className={styles.text}>
            FitAashiq v{__APP_VERSION__} · made by AawaraAashiq. Fonts: Bricolage Grotesque and
            Instrument Serif (SIL Open Font License). Every illustration, animation and line of copy
            is original. No trackers, no ads, no servers.
          </p>
          <p className={styles.text}>
            Built with open-source software:{' '}
            {/* A new tab: an installed app on iOS has no back button out of a text file. */}
            <a
              href={`${import.meta.env.BASE_URL}licenses/third-party-notices.txt`}
              target="_blank"
              rel="noopener"
            >
              licences and notices
            </a>
            . Font licences:{' '}
            <a
              href={`${import.meta.env.BASE_URL}licenses/OFL-BricolageGrotesque.txt`}
              target="_blank"
              rel="noopener"
            >
              Bricolage Grotesque
            </a>
            ,{' '}
            <a
              href={`${import.meta.env.BASE_URL}licenses/OFL-InstrumentSerif.txt`}
              target="_blank"
              rel="noopener"
            >
              Instrument Serif
            </a>
            .
          </p>
        </Card>
      </Section>

      {/* The family's other apps: one quiet line, not a wall of locked tiles. A tap says when. */}
      <button
        type="button"
        className={styles.apps}
        onClick={() => {
          const m = soon[nextSoon.current % soon.length]
          nextSoon.current += 1
          if (m?.lockedMoment)
            void pick(m.lockedMoment).then((line) => {
              if (line) toast(line)
            })
        }}
      >
        AawaraAashiq ke aur apps aa rahe hain: {soon.map((m) => m.title).join(' · ')}
      </button>

      <Sheet
        open={confirm === 'delete'}
        onClose={() => {
          setConfirm(null)
        }}
        title="Delete all data?"
      >
        <div className={styles.settings}>
          <p className={styles.text}>
            This permanently deletes your profile, plan, workouts and body weight from this phone.
            It cannot be undone. Export a backup first if you might want it later.
          </p>
          <Button
            variant="danger"
            size="lg"
            block
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void deleteAllData().then(
                () => {
                  window.location.hash = '/'
                  window.location.reload()
                },
                (e: unknown) => {
                  setBusy(false)
                  setConfirm(null)
                  toast(`Delete nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
                },
              )
            }}
          >
            Yes, delete everything
          </Button>
          <Button
            variant="ghost"
            block
            onClick={() => {
              setConfirm(null)
            }}
          >
            Cancel
          </Button>
        </div>
      </Sheet>
      <Sheet
        open={confirm !== null && confirm !== 'delete'}
        onClose={() => {
          setConfirm(null)
        }}
        title="Replace data with this backup?"
      >
        <div className={styles.settings}>
          <p className={styles.text}>
            Everything currently on this phone will be replaced by the backup. Export first if
            unsure.
          </p>
          <Button
            size="lg"
            block
            disabled={busy}
            onClick={() => {
              if (confirm === null || confirm === 'delete') return
              setBusy(true)
              void importBackup(confirm.text, undefined, confirm.size).then(
                (r) => {
                  setBusy(false)
                  setConfirm(null)
                  if (r.ok) toast(`Backup restored: ${String(r.sessions)} workouts.`, 'plain')
                  else
                    toast(
                      r.reason === 'future_version'
                        ? 'This backup is from a newer FitAashiq. Update the app first.'
                        : 'This is not a valid FitAashiq backup. Nothing was changed.',
                      'plain',
                    )
                },
                (e: unknown) => {
                  // The restore is one transaction: a failure leaves the old data in place.
                  setBusy(false)
                  setConfirm(null)
                  toast(
                    `Import nahi hua (${reasonOf(e)}). Nothing was changed; reload and try again.`,
                    'plain',
                  )
                },
              )
            }}
          >
            Replace my data
          </Button>
          <Button
            variant="ghost"
            block
            onClick={() => {
              setConfirm(null)
            }}
          >
            Cancel
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}

/**
 * Voice coach (ADR-028): hidden where the browser can't speak; switched off, with the reason,
 * where it has only cloud voices (the line has your name and workout in it).
 */
function VoiceCoach({ on, name }: { on: boolean; name: string }) {
  const state = useVoiceState()
  if (state === 'unsupported') return null
  const none = state === 'none'
  return (
    <Toggle
      label="Voice coach"
      hint={
        none
          ? 'Is phone pe offline awaaz nahi mili. Phone ki text-to-speech settings mein ek voice download karo.'
          : 'Rest khatam hote hi agla set bol ke batata hai. Chime se alag, aur sab phone pe hi.'
      }
      checked={on && !none}
      disabled={none}
      onChange={(voice) => {
        void updateSettings({ voice })
        // A sample, straight from the tap: it also unlocks speech on iOS.
        if (voice) speak(`Voice coach on. Chalo ${name.trim() || 'Aashiq'}!`)
      }}
    />
  )
}

/**
 * Who this is (v2 P3): the Rishta heart, the nickname, "414 dates · Saat Janam", and whether the
 * data is backed up. The level is read through the same history hook as Home's Rishta card
 * (useHistory, ADR-027), cached per page, so it is never worked out a second way; the card keeps
 * its shape while it loads.
 */
function ProfileCard({
  nickname,
  lastBackupAt,
  onBackup,
}: {
  nickname: string
  lastBackupAt: number | null
  onBackup: () => void
}) {
  const stats = useStats()
  const history = useHistory(stats?.done)
  const now = useNow(3_600_000)
  const r = history?.rishta
  const dates = stats?.done.length
  const stale = lastBackupAt === null || now - lastBackupAt > BACKUP_STALE_MS
  return (
    <section
      className={styles.profile}
      // Saat Janam, the top level: the card wears the earned gold (ADR-031).
      data-top={r?.next === null || undefined}
      aria-labelledby="profile-name"
    >
      <div className={styles.who}>
        <span className={styles.heart}>
          <LiquidHeart
            fill={r?.progress ?? 0}
            level={r?.level ?? 1}
            gold={r?.next === null}
            size={48}
          />
        </span>
        <div className={styles.whoText} aria-busy={r === undefined || undefined}>
          <h2 id="profile-name" className={styles.nick}>
            {nickname.trim() || 'Aashiq'}
          </h2>
          <p className={styles.level}>
            {dates === undefined ? (
              ' '
            ) : (
              <>
                {dates === 0 ? (
                  'Pehli date baaki'
                ) : (
                  <>
                    <span className="num">{dates.toLocaleString('en-IN')}</span>{' '}
                    {dates === 1 ? 'date' : 'dates'}
                  </>
                )}
                {r ? (
                  <>
                    {' · '}
                    <span className={styles.levelName}>{r.name}</span>
                    <span className="visually-hidden">
                      , Rishta level {r.level} of {r.reachedAt.length}
                    </span>
                  </>
                ) : null}
              </>
            )}
          </p>
        </div>
      </div>
      <div className={styles.backup}>
        <p className={styles.backupText}>
          Last backup:{' '}
          {lastBackupAt === null
            ? 'kabhi nahi'
            : new Date(lastBackupAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
        </p>
        {stale ? (
          <button type="button" className={styles.backupCta} onClick={onBackup}>
            {lastBackupAt === null ? 'Backup lo' : 'Naya backup lo'}
            <Icon name="next" size={16} />
          </button>
        ) : (
          <span className={styles.backupOk}>
            <Icon name="check" size={16} /> Safe
          </span>
        )}
      </div>
    </section>
  )
}

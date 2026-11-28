import { useState } from 'react'
import { useCopyLine } from '../../../app/useCopy.ts'
import type { Moment } from '../../../core/copy/types.ts'
import { pauseWeek } from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Choice } from '../../../ui/components/Controls.tsx'
import { LoveLine } from '../../../ui/components/Layout.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import styles from './sheets.module.css'

type Excuse =
  | 'tired'
  | 'no_time'
  | 'no_mood'
  | 'work'
  | 'sore'
  | 'weather'
  | 'party'
  | 'travel'
  | 'sick'
  | 'injured'

const EXCUSES: { value: Excuse; label: string }[] = [
  { value: 'tired', label: 'Thakaan hai' },
  { value: 'no_time', label: 'Time nahi hai' },
  { value: 'no_mood', label: 'Mood nahi hai' },
  { value: 'work', label: 'Kaam / padhai' },
  { value: 'sore', label: 'Body sore hai' },
  { value: 'weather', label: 'Mausam' },
  { value: 'party', label: 'Party thi' },
  { value: 'travel', label: 'Travel pe' },
  { value: 'sick', label: 'Tabiyat kharab' },
  { value: 'injured', label: 'Chot lagi hai' },
]

const KIND: ReadonlySet<Excuse> = new Set(['sick', 'injured', 'travel'])

/** "Aaj skip": roast the excuse, never the person — and be kind when it's a real reason. */
export function SkipSheet({
  open,
  onClose,
  onQuick,
}: {
  open: boolean
  onClose: () => void
  onQuick: () => void
}) {
  const [excuse, setExcuse] = useState<Excuse | null>(null)
  const toast = useToast()
  const line = useCopyLine(excuse ? (`excuse_${excuse}` as Moment) : null, {}, excuse ?? '')
  const close = () => {
    setExcuse(null)
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title="Kya hua?" stepKey={excuse ?? 'reasons'}>
      <div className={styles.stack}>
        <Choice label="Reason for skipping" value={excuse} onChange={setExcuse} options={EXCUSES} />
        {excuse ? (
          <>
            <LoveLine text={line} />
            {KIND.has(excuse) ? (
              <>
                <p className={styles.note}>
                  {excuse === 'travel'
                    ? 'Pausing keeps your streak safe this week. Hotel room? Try "Aaj ghar pe" for a bodyweight session.'
                    : 'Rest and recover. Pausing keeps your streak safe this week; come back gently.'}
                </p>
                <Button
                  size="lg"
                  block
                  onClick={() => {
                    void pauseWeek(
                      excuse === 'sick' || excuse === 'injured' ? excuse : 'travel',
                    ).then(() => {
                      toast('Streak paused for this week. Jaldi milte hain.')
                      close()
                    })
                  }}
                >
                  Is hafte ka streak pause karo
                </Button>
              </>
            ) : (
              <Button size="lg" block onClick={onQuick}>
                Chhoti si date: main lifts only (~20 min)
              </Button>
            )}
            <Button variant="ghost" block onClick={close}>
              Theek hai, next time pakka
            </Button>
          </>
        ) : null}
      </div>
    </Sheet>
  )
}

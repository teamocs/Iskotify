import { useState } from 'react'
import { Sheet } from '../../ui/Sheet'
import { Button } from '../../ui/Button'
import { Text } from '../../ui/Text'

export interface SectionEnded {
  /** Every section whose clock ran out since the student last answered. */
  ended: string[]
  next: { name: string; questions: number; minutes: number }
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

/** "Math", "Math and Science", "Math, Science and Reading". */
function listNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * A section-timed exam moved the student on because a section's time ran out
 * (UX audit F15). It says which one, what comes next, and that the next clock
 * is already running: the exam does not wait for this sheet.
 */
export function SectionEndedSheet({ notice, onContinue }: { notice: SectionEnded | null; onContinue: () => void }) {
  // Keep the words up while the sheet leaves.
  const [shown, setShown] = useState(notice)
  if (notice && notice !== shown) setShown(notice)
  if (!shown) return null
  const { ended, next } = shown
  const names = listNames(ended)
  return (
    <Sheet
      visible={!!notice}
      title={`Time’s up for ${names}`}
      onClose={onContinue}
      footer={<Button label={`Continue to ${next.name}`} onPress={onContinue} fullWidth size="lg" />}
    >
      <Text role="body" maxFontSizeMultiplier={1.6}>
        {`Next: ${next.name}, ${count(next.questions, 'question')} in ${count(next.minutes, 'minute')}. Its clock is running. Your answers in ${names} are saved, and you can’t go back to ${ended.length === 1 ? 'it' : 'them'}.`}
      </Text>
    </Sheet>
  )
}

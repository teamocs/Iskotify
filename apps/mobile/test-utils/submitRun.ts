import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

/**
 * Presses the review sheet's Submit button the way a student does. A run with
 * unanswered questions asks once more through the system Alert, so its "Submit"
 * is pressed too; a finished run submits straight away and shows no Alert.
 * `taps` presses the last button again before the submit settles.
 * Needs `Alert.alert` to be a jest spy or mock.
 */
export async function pressSubmit(name: RegExp, taps = 1): Promise<void> {
  const button = await screen.findByRole('button', { name })
  const alerts = (Alert.alert as unknown as jest.Mock).mock.calls
  const before = alerts.length
  await act(async () => {
    fireEvent.press(button)
    const asked = alerts.length > before
    const confirm = asked
      ? (alerts[alerts.length - 1]![2] as { text: string; onPress?: () => void }[]).find(b => b.text === 'Submit')!.onPress!
      : () => fireEvent.press(button)
    for (let i = asked ? 0 : 1; i < taps; i++) confirm()
  })
}

/** Opens the review sheet from the last question, then submits. */
export async function reviewAndSubmit(name: RegExp): Promise<void> {
  fireEvent.press(screen.getByText('Review'))
  await pressSubmit(name)
}

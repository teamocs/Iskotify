import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Modal, Platform } from 'react-native'
import { waitForSheetExit } from '../../../test-utils/sheet'
import { confirmAction, dismissDialog, notify } from '../../../utils/confirmAction'
import { WebDialogHost } from '../WebDialogHost'

let mockPathname = '/a'
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }))

describe('WebDialogHost', () => {
  const os = Platform.OS
  beforeAll(() => { Platform.OS = 'web' })
  afterAll(() => { Platform.OS = os })

  const ask = (onConfirm: () => void) =>
    act(() => confirmAction('Leave the exam?', 'Your progress is saved.', 'Leave', onConfirm, { cancelLabel: 'Stay' }))

  it('shows nothing until something asks', () => {
    render(<WebDialogHost />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('confirming runs the action once and closes', async () => {
    const onConfirm = jest.fn()
    render(<WebDialogHost />)
    ask(onConfirm)
    expect(screen.getByText('Your progress is saved.')).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Leave' }))
    fireEvent.press(screen.getByRole('button', { name: 'Leave' })) // a double tap while it slides away
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await waitForSheetExit()
    expect(screen.queryByText('Your progress is saved.')).toBeNull()
  })

  it('the cancel button is a no, and the dialog can ask again', async () => {
    const onConfirm = jest.fn()
    render(<WebDialogHost />)
    ask(onConfirm)
    fireEvent.press(screen.getByRole('button', { name: 'Stay' }))
    await waitForSheetExit()
    expect(onConfirm).not.toHaveBeenCalled()
    ask(onConfirm)
    fireEvent.press(screen.getByRole('button', { name: 'Leave' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('a message has one button', () => {
    render(<WebDialogHost />)
    act(() => notify('Export complete', 'Saved as notes.json'))
    expect(screen.getByRole('button', { name: 'OK' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  // react-native-web appends a modal to the page when it mounts, and the last
  // one is on top. Reusing the first sheet would open later questions under
  // any sheet mounted in between (e.g. the exam review sheet).
  it('every question mounts a new sheet, so it lands on top of the ones already there', async () => {
    render(<WebDialogHost />)
    ask(jest.fn())
    const first = screen.UNSAFE_getByType(Modal).instance ?? screen.getByTestId('sheet-panel')
    fireEvent.press(screen.getByRole('button', { name: 'Stay' }))
    ask(jest.fn()) // asked again before the first has even gone
    expect(screen.UNSAFE_getAllByType(Modal)).toHaveLength(1)
    const second = screen.UNSAFE_getByType(Modal).instance ?? screen.getByTestId('sheet-panel')
    expect(second).not.toBe(first)
  })

  it('closes without a yes when its subject is over', async () => {
    const onConfirm = jest.fn()
    render(<WebDialogHost />)
    ask(onConfirm)
    act(() => dismissDialog())
    await waitForSheetExit()
    expect(screen.queryByText('Your progress is saved.')).toBeNull()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('closes when the student moves to another page', async () => {
    const view = render(<WebDialogHost />)
    ask(jest.fn())
    mockPathname = '/b'
    view.rerender(<WebDialogHost />)
    await waitForSheetExit()
    expect(screen.queryByText('Your progress is saved.')).toBeNull()
  })

  it('a screen reader hears the message with the title', () => {
    render(<WebDialogHost />)
    ask(jest.fn())
    const id = screen.UNSAFE_getByType(Modal).props['aria-describedby']
    expect(id).toBeTruthy()
    expect(screen.getByText('Your progress is saved.').props.nativeID).toBe(id)
  })
})

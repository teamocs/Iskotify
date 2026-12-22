import React from 'react'
import { render, fireEvent, act } from '@testing-library/react-native'
import { QuickReminderForm } from '../QuickReminderForm'
import { reminderTimes } from '../../../utils/reminderTimes'

jest.mock('../../../theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      bg: '#fff', surface: '#f5f5f7', surface2: '#fff', border: '#0001',
      textPrimary: '#111', textSecondary: '#444', textTertiary: '#777', accentText: '#800', accent: '#800',
    },
    typo: { xs: 11, sm: 13, md: 15, lg: 18, xl: 22 },
  }),
}))

describe('QuickReminderForm', () => {
  const baseProps = {
    dayStartMs: new Date(2036, 10, 16).getTime(),
    onSave: jest.fn(),
    onOpenEditor: jest.fn(),
    onCancel: jest.fn(),
  }

  beforeEach(() => {
    baseProps.onSave.mockReset()
    baseProps.onOpenEditor.mockReset()
    baseProps.onCancel.mockReset()
  })

  it('names every input for screen readers and does not grab focus on open', () => {
    const { getByLabelText, getByText } = render(<QuickReminderForm {...baseProps} />)
    const title = getByLabelText('Title')
    // Focus would race the Sheet's title announcement.
    expect(title.props.autoFocus).toBeFalsy()
    expect(getByLabelText('Content (optional)')).toBeTruthy()
    fireEvent.press(getByText('Make it a checklist'))
    expect(getByLabelText('Item 1')).toBeTruthy()
  })

  it('disables the Save button when title is empty', () => {
    const { getByText } = render(<QuickReminderForm {...baseProps} />)
    const save = getByText('Save')
    fireEvent.press(save)
    expect(baseProps.onSave).not.toHaveBeenCalled()
  })

  it('calls onSave with title + type=text + noon-of-day reminderAt when text mode', () => {
    const { getByPlaceholderText, getByText } = render(<QuickReminderForm {...baseProps} />)
    fireEvent.changeText(getByPlaceholderText("What's the reminder?"), 'Review Algebra')
    fireEvent.press(getByText('Save'))
    expect(baseProps.onSave).toHaveBeenCalledTimes(1)
    const args = baseProps.onSave.mock.calls[0][0]
    expect(args.title).toBe('Review Algebra')
    expect(args.type).toBe('text')
    expect(args.content).toBe('')
    const expectedNoon = new Date(2036, 10, 16, 12).getTime()
    expect(args.reminderAt).toBe(expectedNoon)
  })

  it('switches to checklist mode when [Make it a checklist] is pressed', () => {
    const { getByText, queryByPlaceholderText, queryByLabelText } = render(<QuickReminderForm {...baseProps} />)
    expect(queryByLabelText('Content (optional)')).toBeTruthy()
    fireEvent.press(getByText('Make it a checklist'))
    expect(queryByLabelText('Content (optional)')).toBeNull()
    expect(queryByPlaceholderText('First item')).toBeTruthy()
  })

  it('emits type=checklist with JSON-encoded content when checklist mode is saved', () => {
    const { getByPlaceholderText, getByText } = render(<QuickReminderForm {...baseProps} />)
    fireEvent.changeText(getByPlaceholderText("What's the reminder?"), 'Pack')
    fireEvent.press(getByText('Make it a checklist'))
    fireEvent.changeText(getByPlaceholderText('First item'), 'Ballpens')
    fireEvent.press(getByText('Save'))
    expect(baseProps.onSave).toHaveBeenCalledTimes(1)
    const args = baseProps.onSave.mock.calls[0][0]
    expect(args.type).toBe('checklist')
    const parsed = JSON.parse(args.content)
    expect(parsed).toEqual([{ id: expect.any(String), text: 'Ballpens', isChecked: false }])
  })

  it('calls onOpenEditor when [Open in editor] is pressed (and includes current form data)', () => {
    const { getByPlaceholderText, getByText } = render(<QuickReminderForm {...baseProps} />)
    fireEvent.changeText(getByPlaceholderText("What's the reminder?"), 'Half-typed')
    fireEvent.press(getByText('Open in editor'))
    expect(baseProps.onOpenEditor).toHaveBeenCalledTimes(1)
    expect(baseProps.onOpenEditor.mock.calls[0][0]).toMatchObject({ title: 'Half-typed', type: 'text' })
  })
})

describe('reminder times', () => {
  const day = (h: number, m = 0) => new Date(2026, 9, 5, h, m).getTime()
  const midnight = day(0)
  const names = (now: number) => reminderTimes(midnight, now).map(s => s.label)

  it('offers morning, noon and evening on a later day', () => {
    expect(reminderTimes(midnight, midnight - 3_600_000 * 30)).toEqual([
      { value: 'morning', label: 'Morning', at: day(8) },
      { value: 'noon', label: 'Noon', at: day(12) },
      { value: 'evening', label: 'Evening', at: day(18) },
    ])
  })

  it('drops the times that have gone today and offers an hour from now instead', () => {
    expect(names(day(7))).toEqual(['Morning', 'Noon', 'Evening'])
    expect(names(day(13))).toEqual(['In 1 hour', 'Evening'])
    expect(names(day(20))).toEqual(['In 1 hour'])
    expect(names(day(23, 30))).toEqual([])
    expect(names(day(12) + 86_400_000)).toEqual([])
  })

  describe('in the form', () => {
    afterEach(() => { jest.useRealTimers() })
    const open = (now: number) => {
      jest.useFakeTimers({ now })
      const onSave = jest.fn()
      const view = render(<QuickReminderForm dayStartMs={midnight} onSave={onSave} onOpenEditor={jest.fn()} />)
      return { onSave, ...view }
    }

    it('saves the chosen time and says when it will ring', () => {
      const { onSave, getByRole, getByLabelText, getByText } = open(day(6))
      expect(getByText('Reminds you at 12:00 PM.')).toBeTruthy()
      fireEvent.press(getByRole('radio', { name: 'Evening' }))
      expect(getByText('Reminds you at 6:00 PM.')).toBeTruthy()
      fireEvent.changeText(getByLabelText('Title'), 'Review')
      fireEvent.press(getByRole('button', { name: 'Save' }))
      expect(onSave.mock.calls[0][0].reminderAt).toBe(day(18))
    })

    it('never saves a time that went by while the form was open', () => {
      const { onSave, getByRole, getByLabelText, getByText, queryByRole } = open(day(11, 59))
      fireEvent.changeText(getByLabelText('Title'), 'Review')
      act(() => { jest.setSystemTime(day(12, 1)) })
      fireEvent.press(getByRole('button', { name: 'Save' }))
      expect(onSave).not.toHaveBeenCalled()
      expect(queryByRole('radio', { name: 'Noon' })).toBeNull()
      expect(getByText('Reminds you an hour after you save.')).toBeTruthy()
      fireEvent.press(getByRole('button', { name: 'Save' }))
      expect(onSave.mock.calls[0][0].reminderAt).toBe(day(13, 1))
    })

    it('says so when the day has no time left', () => {
      const { getByText, queryByRole } = open(day(9) + 86_400_000)
      expect(getByText(/This day has passed/)).toBeTruthy()
      expect(queryByRole('button', { name: 'Save' })).toBeNull()
    })
  })
})

import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react-native'
import { QuestionNavPanel } from '../QuestionNavPanel'
import { aria } from '../../../test-utils/aria'

const base = {
  total: 6,
  currentIdx: 2,
  answeredIdxs: new Set([0, 1]),
  markedIdxs: new Set([4]),
  floorIdx: 0,
  onJump: jest.fn(),
}

describe('QuestionNavPanel (desktop side panel)', () => {
  beforeEach(() => base.onJump.mockClear())

  it('is a labelled region with a heading and an answered count', () => {
    render(<QuestionNavPanel {...base} />)
    expect(screen.getByRole('header', { name: 'Questions' })).toBeTruthy()
    expect(screen.getByText('2 of 6 answered')).toBeTruthy()
  })

  it('names every cell by number and state, and names the current one "current question"', () => {
    render(<QuestionNavPanel {...base} />)
    expect(screen.getByLabelText('Question 1, answered')).toBeTruthy()
    expect(screen.getByLabelText('Question 5, unanswered, marked for review')).toBeTruthy()
    expect(screen.getByLabelText('Question 3, unanswered, current question')).toBeTruthy()
    expect(screen.getAllByLabelText(/current question/)).toHaveLength(1)
  })

  it('gives every cell at least a 44pt target', () => {
    render(<QuestionNavPanel {...base} />)
    const cell = screen.getByLabelText('Question 1, answered')
    const flat = Object.assign({}, ...[cell.props.style].flat(Infinity).filter(Boolean))
    expect(flat.minWidth ?? flat.width).toBeGreaterThanOrEqual(44)
    expect(flat.minHeight ?? flat.height).toBeGreaterThanOrEqual(44)
  })

  it('shows a non-colour mark on answered cells', () => {
    render(<QuestionNavPanel {...base} />)
    expect(screen.getAllByTestId('qgrid-answered-mark', { includeHiddenElements: true })).toHaveLength(2)
  })

  it('jumps to a tapped question', () => {
    render(<QuestionNavPanel {...base} />)
    fireEvent.press(screen.getByLabelText('Question 4, unanswered'))
    expect(base.onJump).toHaveBeenCalledWith(3)
  })

  it('disables questions in a locked (expired) section', () => {
    render(<QuestionNavPanel {...base} floorIdx={2} />)
    const locked = screen.getByLabelText('Question 1, answered, locked until you finish this section')
    expect(aria(locked, 'aria-disabled')).toBe(true)
    fireEvent.press(locked)
    expect(base.onJump).not.toHaveBeenCalled()
  })

  // Review finding (HIGH): react-native-web 0.21 ignores the nested
  // accessibilityState prop, so on web the current/locked state never reached
  // the DOM. The grid passes aria-selected / aria-disabled instead (RN maps
  // them natively; RNW writes them to the DOM).
  describe('web-safe ARIA props', () => {
    const cellProps = (label: string) =>
      screen.UNSAFE_getAllByProps({ accessibilityLabel: label }).find(n => typeof n.type !== 'string')!.props

    // aria-selected is invalid on role="button" (browser screen readers
    // ignore it), so "current" lives in the name, same as SectionGrid.
    it('does not put aria-selected on button cells', () => {
      render(<QuestionNavPanel {...base} />)
      expect(cellProps('Question 3, unanswered, current question')['aria-selected']).toBeUndefined()
      expect(cellProps('Question 4, unanswered')['aria-selected']).toBeUndefined()
    })

    it('marks locked cells with aria-disabled', () => {
      render(<QuestionNavPanel {...base} floorIdx={2} />)
      expect(cellProps('Question 1, answered, locked until you finish this section')['aria-disabled']).toBe(true)
      expect(cellProps('Question 3, unanswered, current question')['aria-disabled']).toBe(false)
    })
  })
})

describe('QuestionNavPanel: section ceiling (B1)', () => {
  beforeEach(() => base.onJump.mockClear())

  it('locks cells at and beyond ceilIdx and never jumps into them', () => {
    render(<QuestionNavPanel {...base} ceilIdx={4} />)
    const cell = screen.getByLabelText('Question 5, unanswered, marked for review, locked until you finish this section')
    expect(aria(cell, 'aria-disabled')).toBe(true)
    fireEvent.press(cell)
    expect(base.onJump).not.toHaveBeenCalled()
    fireEvent.press(screen.getByLabelText('Question 4, unanswered'))
    expect(base.onJump).toHaveBeenCalledWith(3)
  })
})

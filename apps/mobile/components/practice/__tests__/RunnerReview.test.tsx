import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { RunnerReview, type RunnerReviewItem } from '../runner/RunnerReview'

const item = (sectionName: string, i: number): RunnerReviewItem => ({
  id: `${sectionName}-${i}`,
  sectionName,
  questionText: `${sectionName} question ${i}`,
  options: ['one', 'two'],
  correctIndex: 0,
  explanation: 'Because.',
})
const items = [
  ...Array.from({ length: 30 }, (_, i) => item('Math', i)),
  ...Array.from({ length: 20 }, (_, i) => item('Science', i)),
]
const cards = () => screen.queryAllByTestId('review-option-correct').length
const heading = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}, `) })
const frame = () => act(() => { jest.advanceTimersByTime(17) })
const settle = () => { for (let i = 0; i < 20; i++) frame() }

describe('RunnerReview: a long review never freezes the page', () => {
  beforeEach(() => { jest.useFakeTimers() })
  afterEach(() => { jest.useRealTimers() })

  it('shows the first cards at once and brings in the rest a few at a time, in order', () => {
    render(<RunnerReview items={items} answers={{}} expandAll />)
    const first = cards()
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThanOrEqual(10)
    expect(screen.getByText(/Math question 0$/)).toBeTruthy()
    expect(screen.queryByText(/Science question 0$/)).toBeNull()

    let before = first
    frame()
    expect(cards()).toBeGreaterThan(before)
    expect(cards() - before).toBeLessThanOrEqual(10)

    settle()
    before = cards()
    expect(before).toBe(items.length)
  })

  it('keeps each question its number in the run when some are left out', () => {
    render(<RunnerReview items={[{ ...item('Math', 0), number: 1 }, { ...item('Math', 7), number: 8 }]} answers={{}} expandAll />)
    settle()
    expect(screen.getByText(/^Q8\. Math question 7$/)).toBeTruthy()
  })

  it('says a section is still filling, and stops saying so', () => {
    render(<RunnerReview items={items} answers={{}} />)
    fireEvent.press(heading('Math'))
    expect(screen.getByTestId('review-section-Math').props['aria-busy']).toBe(true)
    settle()
    expect(screen.getByTestId('review-section-Math').props['aria-busy']).toBe(false)
  })

  it('opens every section on "Review N answers", even one closed by hand, and each can still be closed', () => {
    const { rerender } = render(<RunnerReview items={items} answers={{}} />)
    fireEvent.press(heading('Math'))
    fireEvent.press(heading('Math'))
    expect(cards()).toBe(0)

    rerender(<RunnerReview items={items} answers={{}} expandAll />)
    settle()
    expect(cards()).toBe(50)

    fireEvent.press(heading('Math'))
    expect(heading('Math').props['aria-expanded'] ?? heading('Math').props.accessibilityState?.expanded).toBe(false)
    expect(cards()).toBe(20)
  })

  it('keeps a short section on screen when a long one above it opens', () => {
    render(<RunnerReview items={items.slice(0, 34)} answers={{}} />)
    fireEvent.press(heading('Science'))
    settle()
    expect(cards()).toBe(4)
    fireEvent.press(heading('Math'))
    expect(screen.getByText(/Science question 3$/)).toBeTruthy()
  })

  it('keeps the cards already on screen when another section opens above them', () => {
    render(<RunnerReview items={items} answers={{}} />)
    fireEvent.press(heading('Science'))
    settle()
    fireEvent.press(heading('Math'))
    expect(screen.getByText(/Science question 19$/)).toBeTruthy()
    settle()
    expect(cards()).toBe(50)
  })
})

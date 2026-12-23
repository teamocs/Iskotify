import React from 'react'
import { act, render, screen } from '@testing-library/react-native'
import { ExamFocusHeader } from '../ExamFocusHeader'

const NOW = new Date('2026-12-23T08:00:00Z').getTime()
const base = { title: 'Math', position: 1, total: 10, answered: 0, onLeave: () => {} }
const clocks = () => screen.getAllByRole('timer').map(n => n.props.accessibilityLabel)
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms) })

describe('ExamFocusHeader clocks', () => {
  beforeEach(() => { jest.useFakeTimers({ now: NOW }) })
  afterEach(() => { jest.useRealTimers() })

  it('shows the right time at once and ticks by itself, with no new props', () => {
    render(<ExamFocusHeader {...base} endTime={NOW + 90_000} ticking />)
    expect(clocks()).toEqual(['Time left: 01:30'])
    wait(3000)
    expect(clocks()).toEqual(['Time left: 01:27'])
  })

  it('leads with the section clock, and follows it to the next section', () => {
    const { rerender } = render(<ExamFocusHeader {...base} endTime={NOW + 600_000} sectionEndTime={NOW + 60_000} ticking />)
    expect(clocks()).toEqual(['Section time left: 01:00', 'Total time left: 10:00'])
    wait(60_000)
    rerender(<ExamFocusHeader {...base} endTime={NOW + 600_000} sectionEndTime={NOW + 180_000} ticking />)
    expect(clocks()).toEqual(['Section time left: 02:00', 'Total time left: 09:00'])
  })

  it('stands still while the run is paused or being submitted, and never goes below zero', () => {
    const { rerender } = render(<ExamFocusHeader {...base} endTime={NOW + 5000} ticking />)
    wait(2000)
    rerender(<ExamFocusHeader {...base} endTime={NOW + 5000} ticking={false} />)
    wait(10_000)
    expect(clocks()).toEqual(['Time left: 00:03'])
    rerender(<ExamFocusHeader {...base} endTime={NOW + 5000} ticking />)
    expect(clocks()).toEqual(['Time left: 00:00'])
  })

  it('has no clock for a drill that shows answers as you go', () => {
    render(<ExamFocusHeader {...base} endTime={null} ticking />)
    expect(screen.queryAllByRole('timer')).toHaveLength(0)
  })
})

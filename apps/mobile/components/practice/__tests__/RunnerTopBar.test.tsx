import React from 'react'
import { AccessibilityInfo } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { TimerCapsule, RunnerTopBar, TIME_NOTE_MS, fmtClock } from '../runner/RunnerTopBar'

// iOS redesign P4 review: the timer capsule is a role="timer" with tabular
// figures, and it SPEAKS low time exactly once at 5 minutes and once at
// 1 minute — never per second (a screen reader would be flooded).

describe('TimerCapsule low-time announcements', () => {
  let announce: jest.SpyInstance
  beforeEach(() => { announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}) })
  afterEach(() => announce.mockRestore())

  function tick(from: number, to: number) {
    const { rerender } = render(<TimerCapsule label="Time left" secs={from} emphasis />)
    for (let s = from - 1; s >= to; s--) rerender(<TimerCapsule label="Time left" secs={s} emphasis />)
  }

  it('says nothing on mount, nor while time is plentiful', () => {
    tick(400, 302)
    expect(announce).not.toHaveBeenCalled()
  })

  it('announces once when crossing 5 minutes and once when crossing 1 minute', () => {
    tick(305, 0)
    expect(announce).toHaveBeenCalledTimes(2)
    expect(announce).toHaveBeenNthCalledWith(1, 'Time left: 5 minutes')
    expect(announce).toHaveBeenNthCalledWith(2, 'Time left: 1 minute')
  })

  it('a timer resumed under 5 minutes stays quiet until the 1-minute mark', () => {
    tick(200, 30)
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith('Time left: 1 minute')
  })

  it('re-rendering at the same second never repeats an announcement', () => {
    const { rerender } = render(<TimerCapsule label="Time left" secs={61} emphasis />)
    rerender(<TimerCapsule label="Time left" secs={60} emphasis />)
    rerender(<TimerCapsule label="Time left" secs={60} emphasis={false} />)
    rerender(<TimerCapsule label="Time left" secs={59} emphasis />)
    expect(announce).toHaveBeenCalledTimes(1)
  })

  it('a clock that jumps past both marks (device asleep) speaks only the one that is true now', () => {
    const { rerender } = render(<TimerCapsule label="Time left" secs={400} emphasis />)
    rerender(<TimerCapsule label="Time left" secs={20} emphasis />)
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith('Time left: 1 minute')
  })

  it('the next section\'s clock warns again at its own marks', () => {
    const { rerender } = render(<TimerCapsule label="Section time left" secs={301} emphasis />)
    rerender(<TimerCapsule label="Section time left" secs={300} emphasis />)
    rerender(<TimerCapsule label="Section time left" secs={600} emphasis />)
    rerender(<TimerCapsule label="Section time left" secs={300} emphasis />)
    expect(announce).toHaveBeenCalledTimes(2)
  })

  it('is a role="timer" with a spoken clock', () => {
    render(<TimerCapsule label="Section time left" secs={125} emphasis />)
    expect(screen.getByRole('timer').props.accessibilityLabel).toBe(`Section time left: ${fmtClock(125)}`)
  })
})

// UX audit F15: the 5-minute notice used to be for screen readers only.
describe('TimerCapsule low-time note', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}) })
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks() })

  it('shows "5 minutes left" for a few seconds as the clock crosses the mark', () => {
    const { rerender } = render(<TimerCapsule label="Time left" secs={301} emphasis />)
    expect(screen.queryByText('5 minutes left')).toBeNull()
    rerender(<TimerCapsule label="Time left" secs={300} emphasis />)
    expect(screen.getByText('5 minutes left')).toBeTruthy()
    rerender(<TimerCapsule label="Time left" secs={298} emphasis />)
    expect(screen.getByText('5 minutes left')).toBeTruthy()
    act(() => { jest.advanceTimersByTime(TIME_NOTE_MS) })
    expect(screen.queryByText('5 minutes left')).toBeNull()
  })

  it('shows "1 minute left" at the last mark, and nothing on a timer resumed below it', () => {
    const { rerender } = render(<TimerCapsule label="Time left" secs={61} emphasis />)
    rerender(<TimerCapsule label="Time left" secs={60} emphasis />)
    expect(screen.getByText('1 minute left')).toBeTruthy()
    screen.unmount()
    render(<TimerCapsule label="Time left" secs={40} emphasis />)
    expect(screen.queryByText('1 minute left')).toBeNull()
  })
})

// UX audit F16: the flag marks a question to come back to; Report moved under the question.
describe('RunnerTopBar mark for review', () => {
  const bar = (marked: boolean, onMark = jest.fn()) => (
    <RunnerTopBar title="Math" position={1} total={4} answered={0} onLeave={jest.fn()} onMark={onMark} marked={marked} />
  )
  it('names what a tap will do', () => {
    const onMark = jest.fn()
    const { rerender } = render(bar(false, onMark))
    fireEvent.press(screen.getByRole('button', { name: 'Mark for review' }))
    expect(onMark).toHaveBeenCalledTimes(1)
    rerender(bar(true, onMark))
    fireEvent.press(screen.getByRole('button', { name: 'Remove review mark' }))
    expect(onMark).toHaveBeenCalledTimes(2)
  })
})

// The clock sits in the title row where it fits, and on its own line where it would squeeze the title.
describe('RunnerTopBar timers', () => {
  const at = (width: number, fontScale: number) => jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width, height: 700, scale: 2, fontScale })
  const timers = [
    { label: 'Section time left', endTime: Date.now() + 600_000, emphasis: true },
    { label: 'Total time left', endTime: Date.now() + 3_600_000, emphasis: false },
  ]
  const bar = () => render(<RunnerTopBar title="Language Proficiency" position={1} total={4} answered={0} onLeave={jest.fn()} onMark={jest.fn()} timers={timers} />)
  const order = () => {
    const tree = JSON.stringify(screen.toJSON())
    return { flag: tree.indexOf('Mark for review'), main: tree.indexOf('Section time left'), total: tree.indexOf('Total time left'), answered: tree.indexOf('Answered 0 of 4') }
  }
  afterEach(() => jest.restoreAllMocks())

  it('a phone at normal text: the main clock before the flag, the total one with the progress bar', () => {
    at(390, 1)
    bar()
    const o = order()
    expect(o.main).toBeLessThan(o.flag)
    expect(o.total).toBeGreaterThan(o.answered)
  })

  it.each([[320, 1], [390, 2]])('%i wide at %ix text: both clocks on a line of their own, every control still there', (width, scale) => {
    at(width, scale)
    bar()
    const o = order()
    expect(o.main).toBeGreaterThan(o.flag)
    expect(o.total).toBeGreaterThan(o.main)
    expect(o.answered).toBeGreaterThan(o.total)
    expect(screen.getAllByRole('timer')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Leave' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mark for review' })).toBeTruthy()
  })
})

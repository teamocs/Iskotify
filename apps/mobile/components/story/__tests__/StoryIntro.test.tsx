/**
 * The opening story: skippable from the start, passable without playing, and
 * fully usable with Reduce Motion on.
 */
import React from 'react'
import { BackHandler } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StoryIntro } from '../StoryIntro'
import { aria } from '../../../test-utils/aria'

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

let mockReduce = false
jest.mock('../../../hooks/usePlatformCapabilities', () => {
  const actual = jest.requireActual('../../../hooks/usePlatformCapabilities')
  return { ...actual, usePlatformCapabilities: () => ({ ...actual.usePlatformCapabilities(), reduceMotion: mockReduce }) }
})

const onLeave = jest.fn()
let back: (() => boolean) | null = null
beforeEach(() => {
  jest.useFakeTimers()
  onLeave.mockClear()
  mockReduce = false
  back = null
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
    back = h as () => boolean
    return { remove: jest.fn() }
  })
})
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks() })

const tick = (ms: number) => act(() => { jest.advanceTimersByTime(ms) })
const press = (name: string | RegExp) => {
  fireEvent.press(screen.getByRole('button', { name }))
  tick(400)
}
function open() {
  render(<StoryIntro leaving={false} onLeave={onLeave} onLeft={jest.fn()} />)
  tick(1000)
}

describe('StoryIntro', () => {
  it('Skip is there as soon as the stage is, and leaves at once', () => {
    open()
    press('Skip the intro')
    expect(onLeave).toHaveBeenCalledTimes(1)
  })

  it('can be passed by pressing on, without playing any scene', () => {
    open()
    press('Say hello')
    expect(screen.getByRole('header', { name: 'Dates come to you' })).toBeTruthy()
    press('Next')
    expect(screen.getByRole('header', { name: 'Every answer teaches you' })).toBeTruthy()
    press('Next')
    expect(screen.getByRole('header', { name: 'Scholarships, step by step' })).toBeTruthy()
    expect(onLeave).not.toHaveBeenCalled()
    press('Set up my plan')
    expect(onLeave).toHaveBeenCalledTimes(1)
  })

  it('a double tap is one tap: no scene is jumped over', () => {
    open()
    fireEvent.press(screen.getByRole('button', { name: 'Say hello' }))
    fireEvent.press(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('header', { name: 'Dates come to you' })).toBeTruthy()
  })

  it('each ring brings a date down', () => {
    open()
    press('Say hello')
    tick(100)
    expect(screen.getByText('Applications open')).toBeTruthy()
    expect(screen.queryByText('Exam day')).toBeNull()
    press(/^Ring Kuya Baw/)
    press(/^Ring Kuya Baw/)
    expect(screen.getByText('Requirements due')).toBeTruthy()
    expect(screen.getByText('Exam day')).toBeTruthy()
  })

  it('a wrong answer is named kindly and still gets the reason', () => {
    open()
    press('Say hello'); press('Next')
    press('Answer 21')
    expect(screen.getByRole('button', { name: 'Answer 21, your answer, not correct' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Answer 23, correct answer' })).toBeTruthy()
    expect(screen.getByText(/23 divides only by 1 and itself/)).toBeTruthy()
  })

  it('the checklist ticks and unticks', () => {
    open()
    press('Say hello'); press('Next'); press('Next')
    const box = () => screen.getByRole('checkbox', { name: 'ID photo' })
    fireEvent.press(box())
    expect(aria(box(), 'aria-checked')).toBe(true)
    fireEvent(box(), 'keyDown', { key: ' ', preventDefault: jest.fn() })
    expect(aria(box(), 'aria-checked')).toBe(false)
  })

  it('Android Back goes to the scene before, and leaves the opening to the system', () => {
    open()
    // No handler of its own on the opening.
    expect(back).toBeNull()
    press('Say hello'); press('Next')
    act(() => { expect(back!()).toBe(true) })
    expect(screen.getByRole('header', { name: 'Dates come to you' })).toBeTruthy()
  })

  it('Reduce Motion: everything is there from the first frame', () => {
    mockReduce = true
    render(<StoryIntro leaving={false} onLeave={onLeave} onLeft={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Skip the intro' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Say hello' })).toBeTruthy()
  })
})

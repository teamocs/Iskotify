import React from 'react'
import { ScrollView, Text } from 'react-native'
import { render, screen, fireEvent, within } from '@testing-library/react-native'
import { RunnerFrame } from '../runner/RunnerFrame'

// UX audit F12: on phones the choices used to sit in their own scroller, capped
// at 42% of the window with no indicator, so choice D could be out of sight with
// nothing saying so. One page now, plus a "More below" cue while any is hidden.

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }: any) => children }))
let mockBp: 'compact' | 'medium' | 'expanded' = 'compact'
jest.mock('../../../hooks/useBreakpoint', () => ({
  ...jest.requireActual('../../../hooks/useBreakpoint'),
  useBreakpoint: () => mockBp,
}))

function frame(pageKey = 0) {
  return (
    <RunnerFrame
      pageKey={pageKey}
      header={<Text>header</Text>}
      question={<Text>the question</Text>}
      options={<Text>the choices</Text>}
      actions={<Text>actions</Text>}
    />
  )
}

/** Lay the page out: `content` tall inside a `view` tall window, scrolled to `y`. */
function layOut({ view, content, y = 0 }: { view: number; content: number; y?: number }) {
  const sv = screen.UNSAFE_getByType(ScrollView)
  fireEvent(sv, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: view } } })
  fireEvent(sv, 'contentSizeChange', 390, content)
  fireEvent.scroll(sv, { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: content }, layoutMeasurement: { width: 390, height: view } } })
}
const more = () => screen.queryByRole('button', { name: 'More below' })

describe('RunnerFrame', () => {
  beforeEach(() => { mockBp = 'compact' })

  it.each(['compact', 'medium', 'expanded'] as const)('%s: the question and its choices share one scrolling column', bp => {
    mockBp = bp
    render(frame())
    expect(screen.UNSAFE_getAllByType(ScrollView)).toHaveLength(1)
    const column = screen.getByTestId('runner-reading-column')
    expect(within(column).getByText('the question')).toBeTruthy()
    expect(within(column).getByText('the choices')).toBeTruthy()
  })

  it('says "More below" while part of the page is out of sight, and not once it is reached', () => {
    render(frame())
    layOut({ view: 500, content: 700 })
    expect(more()).toBeTruthy()
    layOut({ view: 500, content: 700, y: 200 })
    expect(more()).toBeNull()
  })

  it('says nothing when everything fits, give or take a few points', () => {
    render(frame())
    layOut({ view: 500, content: 500 })
    expect(more()).toBeNull()
    layOut({ view: 500, content: 510 })
    expect(more()).toBeNull()
  })

  it('tapping the cue scrolls down', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as any, 'scrollTo').mockImplementation(() => {})
    render(frame())
    layOut({ view: 500, content: 1200, y: 100 })
    scrollTo.mockClear()
    fireEvent.press(more()!)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ animated: true }))
    expect((scrollTo.mock.calls[0]![0] as { y: number }).y).toBeGreaterThan(100)
    scrollTo.mockRestore()
  })

  it('a new question starts at the top; the first one is left alone', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as any, 'scrollTo').mockImplementation(() => {})
    const { rerender } = render(frame(0))
    expect(scrollTo).not.toHaveBeenCalled()
    rerender(frame(1))
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false })
    scrollTo.mockRestore()
  })
})

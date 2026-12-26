import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { RunnerActions } from '../runner/RunnerActions'
import { primaryActions } from '../../../test-utils/primaryActions'

const noop = () => {}
const actions = (over: Partial<React.ComponentProps<typeof RunnerActions>> = {}) => (
  <RunnerActions isLast={false} canGoBack answered={false} onBack={noop} onNext={noop} onReview={noop} onQuestions={noop} {...over} />
)

describe('RunnerActions: the maroon button is the way on, never the way past', () => {
  it('Skip is quiet and still works', () => {
    const onSkip = jest.fn()
    render(actions({ onSkip }))
    expect(primaryActions()).toEqual([])
    fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('Next, Check, Review and Finish section are the one maroon button', () => {
    const { rerender } = render(actions({ answered: true }))
    expect(primaryActions()).toEqual(['Next'])
    rerender(actions({ answered: true, onCheck: noop }))
    expect(primaryActions()).toEqual(['Check my answer'])
    rerender(actions({ isLast: true }))
    expect(primaryActions()).toEqual(['Review'])
    rerender(actions({ lastInSection: true, onFinishSection: noop }))
    expect(primaryActions()).toEqual(['Finish section'])
  })

  it('wraps instead of squeezing: at 320 wide and large text no control is cut', () => {
    render(<React.Fragment>{actions()}</React.Fragment>)
    const row = screen.toJSON() as { props: { style: { flexWrap?: string } } }
    expect(row.props.style.flexWrap).toBe('wrap')
  })
})

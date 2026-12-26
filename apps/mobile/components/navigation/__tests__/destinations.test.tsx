/** The four tabs, and which one each route belongs to. */
import React from 'react'
import { render, screen } from '@testing-library/react-native'
import { AppIcon } from '../../icons/AppIcon'
import { FloatingTabBar } from '../FloatingTabBar'
import { activeDestination, SEARCH_DESTINATION, TAB_DESTINATIONS } from '../destinations'

jest.mock('../../../hooks/useSafeInsets', () => ({ useSafeInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const ROUTE_NAMES = ['index', 'practice', 'explore', 'progress', 'search']

function makeProps(activeName: string) {
  const routes = ROUTE_NAMES.map(name => ({ key: `${name}-key`, name }))
  return {
    state: { index: ROUTE_NAMES.indexOf(activeName), routes },
    navigation: { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() },
    descriptors: {},
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  } as any
}

describe('the tab bar', () => {
  it('shows exactly the four destinations, in order, and never legacy or Profile routes', () => {
    render(<FloatingTabBar {...makeProps('index')} />)
    expect(screen.getAllByRole('tab').map(t => t.props.accessibilityLabel)).toEqual(['Today', 'Practice', 'Explore', 'Progress'])
    for (const old of ['Home', 'Exams', 'Lists', 'Updates', 'Profile']) expect(screen.queryByText(old)).toBeNull()
  })
})

describe('tab icons', () => {
  const key = (name: string) => screen.UNSAFE_getAllByType(AppIcon).find(i => i.props.name === name)!.props.playKey

  it('play when their tab is picked, not when the bar appears or the tab is left', () => {
    const { rerender } = render(<FloatingTabBar {...makeProps('index')} />)
    expect([key('today'), key('explore')]).toEqual([0, 0])
    rerender(<FloatingTabBar {...makeProps('explore')} />)
    expect([key('today'), key('explore')]).toEqual([0, 1])
    rerender(<FloatingTabBar {...makeProps('index')} />)
    expect([key('today'), key('explore')]).toEqual([1, 1])
  })

  it('Search plays as its button turns into the field', () => {
    render(<FloatingTabBar {...makeProps('search')} />)
    expect(screen.UNSAFE_getAllByType(AppIcon).find(i => i.props.name === 'search')!.props.play).toBe('mount')
  })
})

describe('destinations', () => {
  it('defines Today, Practice, Explore, Progress', () => {
    expect(TAB_DESTINATIONS.map(d => d.label)).toEqual(['Today', 'Practice', 'Explore', 'Progress'])
  })

  it('gives Explore and Search different icons', () => {
    expect(TAB_DESTINATIONS.find(d => d.name === 'explore')!.icon).not.toBe(SEARCH_DESTINATION.icon)
  })

  it.each([
    ['/', 'index'],
    ['/index', 'index'],
    ['/(tabs)', 'index'],
    ['/practice', 'practice'],
    ['/explore', 'explore'],
    ['/listings', 'explore'],
    ['/updates', 'explore'],
    ['/progress', 'progress'],
    ['/analytics', 'progress'],
    ['/(tabs)/progress', 'progress'],
    ['/search', 'search'],
    ['/profile', null],
    ['/settings', null],
  ])('maps %s → %s', (path, expected) => {
    expect(activeDestination(path)).toBe(expected)
  })
})

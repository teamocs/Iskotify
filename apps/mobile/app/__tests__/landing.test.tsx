import React from 'react'
import { StyleSheet } from 'react-native'
import { render, screen, fireEvent } from '@testing-library/react-native'
import LandingScreen from '../landing'
import { setAccountNotice, takeAccountNotice, ACCOUNT_DELETED_NOTICE } from '../../services/accountNotice'

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

jest.mock('../../services/supabase', () => ({
  supabase: {
    auth: {
      signInWithOAuth: jest.fn().mockResolvedValue({ data: {}, error: null }),
    },
  },
}))

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn().mockResolvedValue({ type: 'cancel' }),
}))

jest.mock('expo-linking', () => ({
  createURL: jest.fn(() => 'iskotify://auth/callback'),
}))

jest.mock('../../hooks/useDb', () => ({
  useDb: () => ({
    insert: jest.fn(() => ({
      values: jest.fn(() => ({
        onConflictDoUpdate: jest.fn().mockResolvedValue(undefined),
      })),
    })),
  }),
}))

describe('LandingScreen (first impression)', () => {
  it('names the app as the page heading and carries the approved tagline', () => {
    render(<LandingScreen />)
    expect(screen.getByRole('header', { name: 'Iskotify' })).toBeTruthy()
    expect(screen.getByText('Para sa mga Iskolar ng Bayan')).toBeTruthy()
  })

  it('makes no retired "AI-powered" claim', () => {
    render(<LandingScreen />)
    expect(screen.queryByText(/AI-powered/i)).toBeNull()
  })

  it('says plainly what the app is for (entrance exams, schools, scholarships)', () => {
    render(<LandingScreen />)
    expect(screen.getByText(/UPCAT/)).toBeTruthy()
    expect(screen.getByText(/Practice for the exam/)).toBeTruthy()
    expect(screen.getByText(/Find schools and scholarships/)).toBeTruthy()
    expect(screen.getByText(/Know what to do today/)).toBeTruthy()
  })

  it('keeps its own words in the system font (frozen by the owner)', () => {
    render(<LandingScreen />)
    const style = (text: RegExp) => StyleSheet.flatten(screen.getByText(text).props.style)
    expect(style(/UPCAT/)).toMatchObject({ fontFamily: undefined, fontSize: 20, lineHeight: 25, fontWeight: '600' })
    expect(style(/Practice for the exam/)).toMatchObject({ fontFamily: undefined, fontSize: 17, lineHeight: 22 })
    expect(style(/Signing in backs up/)).toMatchObject({ fontFamily: undefined, fontSize: 12, lineHeight: 16 })
  })

  it('offers Google sign-in as the one primary action', () => {
    render(<LandingScreen />)
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy()
  })

  it('lets a student start without an account, straight into onboarding', () => {
    const { router } = require('expo-router')
    jest.clearAllMocks()
    render(<LandingScreen />)
    fireEvent.press(screen.getByRole('button', { name: /Start without an account/ }))
    expect(router.replace).toHaveBeenCalledWith('/onboarding')
  })

  it('explains what signing in is for, without a cloud emoji', () => {
    render(<LandingScreen />)
    expect(screen.getByText(/Signing in backs up your progress/)).toBeTruthy()
  })
})

describe('LandingScreen — after account deletion', () => {
  beforeEach(() => { takeAccountNotice() })

  it('tells the student their account was deleted (polite status, once)', () => {
    setAccountNotice(ACCOUNT_DELETED_NOTICE)
    const { unmount } = render(<LandingScreen />)
    expect(screen.getByText('Your account was deleted.')).toBeTruthy()
    unmount()
    render(<LandingScreen />)
    expect(screen.queryByText('Your account was deleted.')).toBeNull()
  })

  it('shows no notice on a normal visit', () => {
    render(<LandingScreen />)
    expect(screen.queryByText(/account was deleted/)).toBeNull()
  })
})

describe('LandingScreen — Terms and Privacy Policy', () => {
  it('says what continuing means, with both documents one tap away', () => {
    const { router } = require('expo-router')
    render(<LandingScreen />)
    expect(screen.getByText(/By continuing you agree to the/)).toBeTruthy()
    fireEvent.press(screen.getByRole('link', { name: 'Terms' }))
    expect(router.push).toHaveBeenCalledWith('/terms')
    fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }))
    expect(router.push).toHaveBeenCalledWith('/privacy')
  })
})

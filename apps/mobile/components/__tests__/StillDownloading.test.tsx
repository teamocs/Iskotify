import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BACKUP_FAILED_MESSAGE, markSyncDone, markSyncError, markSyncStart, resetSyncStatus } from '../../services/syncStatus'
import { StillDownloading } from '../StillDownloading'

const mockDb = {}
jest.mock('../../hooks/useDb', () => ({ useDb: () => mockDb }))
const mockSync = jest.fn(async (..._args: unknown[]) => {})
jest.mock('../../services/sync', () => ({ syncOnLaunch: (...args: unknown[]) => mockSync(...args) }))

beforeEach(() => { resetSyncStatus(); mockSync.mockClear() })
const fail = (message: string) => act(() => { markSyncStart(); markSyncError(message); markSyncDone() })

it('a download that failed can be run again from the page', () => {
  render(<StillDownloading title="Getting this listing ready" guest />)
  expect(screen.getByText('Getting this listing ready')).toBeTruthy()
  fail('network')
  fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
  expect(mockSync).toHaveBeenCalledWith(mockDb, { guest: true })
  act(() => markSyncStart())
  expect(screen.getByText('Getting this listing ready')).toBeTruthy()
})

it('a failed backup is not a failed download', () => {
  render(<StillDownloading title="Getting this listing ready" />)
  fail(BACKUP_FAILED_MESSAGE)
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
})

// The web glimpse (P4): is this a signed-out web visitor? Native never has
// guests (it has its own "start without an account" flow), so this is false
// there without touching the auth client. A signed-in student with no internet
// is still signed in (services/deviceSession.ts). A failed read counts as signed
// out: the guest routes stay limited and analytics stays off, so that is the safe side.
import { Platform } from 'react-native'
import { getDeviceUser } from './deviceSession'

export async function isSignedOutWebGuest(): Promise<boolean> {
  if (Platform.OS !== 'web') return false
  try {
    return !(await getDeviceUser())
  } catch {
    return true
  }
}

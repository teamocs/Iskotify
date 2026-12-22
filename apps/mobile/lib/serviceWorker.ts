import { Platform } from 'react-native'

/**
 * Lets the web app open without internet after a first visit
 * (scripts/service-worker.js). Production web builds only: in development it
 * would serve old code. Never throws; without it the app just needs a connection.
 */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web' || __DEV__) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').catch((e: unknown) => {
    console.warn('[offline] the app will need a connection to open:', e)
  })
}

/**
 * The browser knows it has no connection. False means "maybe online": a network
 * without internet still reads as connected. Always false on native.
 */
export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

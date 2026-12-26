import { Platform } from 'react-native'
import { radius } from '../../theme/tokens'

/** The resting heights of a routed sheet: half the screen, then full. */
export const SHEET_DETENTS = [0.5, 1]

/**
 * Screen options for a ROUTED sheet (a Stack.Screen presented as a sheet):
 * - iOS: a react-native-screens formSheet that rests at half height and
 *   drags to full, with a grabber and the 28pt sheet corner;
 * - Android: a full page that slides up. Its formSheet keeps the lower half
 *   off screen at rest and scrolling inside does not raise it, so the end of
 *   Profile was out of reach;
 * - web: {} (a plain push; the URL stays the route's own).
 *
 * Use it as `<Stack.Screen name="…" options={sheetRouteOptions()} />`.
 * A route shown this way pads its own top safe area unless `hasSheetEdge`.
 * Forms with text inputs stay in the in-place <Sheet> instead.
 */
export function sheetRouteOptions(os: string = Platform.OS) {
  if (os === 'web') return {}
  if (os === 'android') return { animation: 'slide_from_bottom' as const }
  return {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: SHEET_DETENTS,
    sheetGrabberVisible: true,
    sheetCornerRadius: radius.sheet,
  }
}

/** Whether the route sits in a sheet with its own top edge (the grabber), clear of the status bar. */
export function hasSheetEdge(os: string = Platform.OS): boolean {
  return os === 'ios'
}

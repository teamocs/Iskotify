import { Platform, type TextStyle } from 'react-native'

// ── Design tokens (Refined Maroon, 2026) ─────────────────────────────────────
// One source of truth for color, type, spacing, radius, elevation. Iskotify has
// ONE palette — this light theme; there is no dark mode and no theme setting
// (guarded by __tests__/lightOnly.test.ts). It is contrast-tuned to WCAG:
// primary text ≥ 7:1, secondary ≥ 4.5:1, tertiary ≥ 3:1. Adding a key here
// propagates to every screen via useTheme().

export const lightTheme = {
  bg:            '#fdf4f4',
  surface:       '#ffffff',
  surface2:      'rgba(128,0,0,0.06)',
  border:        'rgba(128,0,0,0.14)',
  textPrimary:   '#2d0a0a',
  textSecondary: '#6b3737',
  textTertiary:  'rgba(45,10,10,0.62)',     // 0.52 → 0.58 → 0.62; measured 5.09:1 on #fdf4f4 and #ffffff
  accent:        '#800000',
  accentText:    '#9b1c1c',
  accentSurface: 'rgba(128,0,0,0.10)',
  accentStrong:  'rgba(128,0,0,0.82)',     // opaque maroon for filled pills, badges, active tabs
  textInverse:   '#ffffff',                // text/icons on the maroon accent
  // Semantic status colors — darker on the light palette so they meet contrast on white.
  success:       '#15803d',                // was #16a34a: 3.05:1, failed AA on both light surfaces → 4.64:1
  successSurface:'rgba(21,128,61,0.10)',
  danger:        '#b91c1c',                // was #dc2626: 4.47:1, just under AA → 5.98:1
  dangerSurface: 'rgba(185,28,28,0.10)',
  warning:       '#b45309',
  warningSurface:'rgba(180,83,9,0.10)',
  // `*Strong` — DESIGN.md's "strong" role: text/icons sitting ON that status's
  // own `*Surface` tint (never on a plain surface — use the DEFAULT color there).
  // The tints blend a saturated color at only 10%
  // over a near-white bg, so the DEFAULT color falls short here — each is
  // darkened until it clears 4.5:1 against its own blended *Surface tint
  // (measured, WCAG relative-luminance formula; mirrors the web preset's
  // `-strong` shades in DESIGN.md):
  //   successStrong #166534 on successSurface-over-bg (~#E6E8E2): 5.77:1
  //   dangerStrong  #991b1b on dangerSurface-over-bg  (~#F6DEDE): 6.50:1
  //   warningStrong #92400e on warningSurface-over-bg (~#F6E4DD): 5.74:1
  // (The base `warning` #b45309 measures only ~4.08:1 here — under AA.)
  successStrong: '#166534',
  dangerStrong:  '#991b1b',
  warningStrong: '#92400e',
  // Opaque (was 0.92): scrolled content showed through behind tab labels.
  tabBar:        '#fdf4f4',
  divider:       'rgba(128,0,0,0.14)',
  surfaceSubtle: 'rgba(128,0,0,0.05)',
  // Elevation — soft maroon-tinted shadows for the warm light palette.
  shadowSm:      '0px 1px 3px rgba(128,0,0,0.08)',
  shadowMd:      '0px 8px 24px rgba(128,0,0,0.12)',
  // Full-screen media viewer (figure zoom): dark so the image is the only
  // bright thing on screen; controls on it use textInverse.
  scrim:         'rgba(0,0,0,0.92)',
  scrimControl:  'rgba(255,255,255,0.15)',
  // ── Redesign M1 (direction C) additions ─────────────────────────────────
  // Borders clear 3:1 (WCAG 1.4.11) against BOTH #fdf4f4 and #ffffff:
  //   successBorder 3.32 / 3.49 · dangerBorder 3.31 / 3.46
  //   warningBorder 3.33 / 3.53 · accentBorder 3.10 / 3.18
  successBorder: 'rgba(21,128,61,0.80)',
  dangerBorder:  'rgba(185,28,28,0.65)',
  warningBorder: 'rgba(180,83,9,0.80)',
  accentBorder:  'rgba(128,0,0,0.50)',
  // Pressed fill for the maroon primary action. White on it: 14.43:1.
  accentPressed: '#5c0000',
  // Sheets/dialogs sit on plain white (all text tokens measured on #ffffff).
  surfaceRaised: '#ffffff',
  backdrop:      'rgba(45,10,10,0.40)',
  // Keyboard focus ring: 10.13:1 on bg.
  focusRing:     '#800000',
  // Boundary of a form control (text field, search, select). `border` is a
  // decorative hairline and can't show where a field is on its own; this
  // clears WCAG 1.4.11's 3:1 on every ground a field sits on. Maroon-tinted
  // grey so it sits in the warm palette. Measured (WCAG formula):
  //   bg #fdf4f4 3.48 · surface #ffffff 3.76 · surfaceRaised 3.76 · surface2 3.09
  inputBorder:   '#9c7c7c',
}

// ── Type: two families, set only by the roles below ──────────────────────────
// Titles and scores are Bricolage Grotesque Bold; everything else is Iskotify
// Text, our subset of IBM Plex Sans ("Plex" is a reserved name). Built by
// scripts/build-fonts.py, embedded on native by the expo-font plugin (app.json,
// so nothing loads at startup), and served to the web by app/+html.tsx.

/** The platform UI font for a given OS: undefined on native (SF Pro, Roboto),
 *  the system stack on web. What the brand fonts fall back to, and what the
 *  frozen landing page still draws in. */
export function systemFontFor(os: string): string | undefined {
  return os === 'web'
    ? "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', Roboto, system-ui, sans-serif"
    : undefined
}

export const systemFont = systemFontFor(Platform.OS)

// The web names come first, then a local stand-in scaled to the same width and
// height (theme/webFonts.ts), so the page barely moves when the font arrives.
const familyFor = (name: string, os: string) =>
  os === 'web' ? `'${name}', '${name} Fallback', ${systemFontFor(os)}` : name

/** Titles and scores: largeTitle, title1, title2, numeric, numericLg. */
export function displayFontFor(os: string): string { return familyFor('Bricolage Grotesque', os) }
/** Everything from title3 down. */
export function textFontFor(os: string): string { return familyFor('Iskotify Text', os) }

export const displayFont = displayFontFor(Platform.OS)
export const textFont = textFontFor(Platform.OS)

/** Apple's type ramp at the default (Large) content size. Floor stays 12. */
export const iosTypeScale = [12, 13, 15, 16, 17, 20, 22, 28, 34] as const

type IosTextRoleStyle = {
  fontFamily: string | undefined
  fontSize: (typeof iosTypeScale)[number]
  lineHeight: number
  fontWeight: '400' | '600' | '700'
  letterSpacing?: number
  fontVariant?: TextStyle['fontVariant']
}

/**
 * iOS text roles (Apple HIG sizes at the default content size). Every line is
 * as tall as its font (1.2 x size for the titles, 1.3 for the text font), so
 * accents and tails never clip; __tests__/typefaces.test.ts reads that from the
 * font files. Titles are drawn a hair tighter (-0.01em); numbers
 * are not, and keep figures of one width.
 * Use via `<Text role>` (components/ui/Text) or `iosTextStyle(role, color)`.
 */
export const iosTextStyles = {
  largeTitle:  { fontFamily: displayFont, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.34 },
  title1:      { fontFamily: displayFont, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.28 },
  title2:      { fontFamily: displayFont, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.22 },
  title3:      { fontFamily: textFont,    fontSize: 20, lineHeight: 26, fontWeight: '600' },
  headline:    { fontFamily: textFont,    fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body:        { fontFamily: textFont,    fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout:     { fontFamily: textFont,    fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontFamily: textFont,    fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote:    { fontFamily: textFont,    fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption:     { fontFamily: textFont,    fontSize: 12, lineHeight: 16, fontWeight: '400' },
  // Timers, scores, countdowns: title2 / largeTitle metrics with tabular figures.
  numeric:     { fontFamily: displayFont, fontSize: 22, lineHeight: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  numericLg:   { fontFamily: displayFont, fontSize: 34, lineHeight: 41, fontWeight: '700', fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, IosTextRoleStyle>

export type IosTextRole = keyof typeof iosTextStyles

/**
 * The iOS system tab bar's labels (app/(tabs)/_layout.ios.tsx only). Naming a
 * font there resets its size to 14, so this repeats the bar's own 10pt; the
 * system shows a large label on a long press at the bigger text sizes.
 */
export const nativeTabLabel = { fontFamily: textFont, fontSize: 10, fontWeight: '500' } as const

/** An iOS text role as a TextStyle, optionally with a colour (a theme token). */
export function iosTextStyle(role: IosTextRole, color?: string): TextStyle {
  const base = iosTextStyles[role] as TextStyle
  return color ? { ...base, color } : { ...base }
}

/**
 * The legacy text API, kept ONLY for app/landing.tsx: the owner froze that page
 * (2026-10-12), so its six styles are written out here in the system font and do
 * not follow the roles above. Every other file uses `<Text role>` or
 * `iosTextStyle()` (guarded by __tests__/iosLanguageComplete.test.ts).
 * @deprecated Landing only.
 */
export const textStyles = {
  title:     { fontFamily: systemFont, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  headline:  { fontFamily: systemFont, fontSize: 20, lineHeight: 25, fontWeight: '600' },
  titleSm:   { fontFamily: systemFont, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body:      { fontFamily: systemFont, fontSize: 17, lineHeight: 22, fontWeight: '400' },
  bodySm:    { fontFamily: systemFont, fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption:   { fontFamily: systemFont, fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const satisfies Record<string, IosTextRoleStyle>

export type TextStyleRole = keyof typeof textStyles

/** @deprecated Landing only. A legacy role as a TextStyle, optionally with a colour. */
export function textStyle(role: TextStyleRole, color?: string): TextStyle {
  const base = textStyles[role] as TextStyle
  return color ? { ...base, color } : { ...base }
}

/** A weight on top of a role. The family stays the role's own; the title font has only 700. */
export function weight<W extends '400' | '500' | '600' | '700'>(w: W): { fontWeight: W } {
  return { fontWeight: w }
}

/**
 * Motion. Native springs feed Reanimated `withSpring`; the curves are their
 * web (CSS / motion) equivalents. Animate transform and opacity only; under
 * Reduce Motion travel becomes a `duration.reduced` crossfade.
 */
export const motion = {
  // Calmer motion (owner feedback, 2026-10-13): snappy and smooth are near
  // critically damped and clamp any overshoot, so nothing bounces sideways.
  spring: {
    snappy: { damping: 34, stiffness: 500, overshootClamping: true },  // press, segments, tab lens, bar
    smooth: { damping: 32, stiffness: 360, overshootClamping: true },  // sheets in, push, large-title band
    bouncy: { damping: 18, stiffness: 300 },  // ONLY the correct-answer check (AnimatedCheck), once
  },
  curve: {
    snappy: { easing: 'cubic-bezier(0.25,0.9,0.3,1)', duration: 200 },
    smooth: { easing: 'cubic-bezier(0.32,0.72,0,1)', duration: 340 },
  },
  duration: {
    fade:      140,  // toasts, skeleton to content, tab content, bar labels
    reduced:   120,  // Reduce Motion crossfade
    sheetExit: 200,  // an in-place sheet leaving
    bar:       260,  // the tab capsule's minimize / expand and search morph (ease-out)
    page:      200,  // a paged flow's crossfade (onboarding, tour)
  },
  stagger: 60,       // between rows that fill one after another (results)
  pageTravel: 8,     // at most this far does a page slide as it fades in
  pressScale: 0.97,
  /**
   * Story motion (owner, 2026-12-23: "be bold and creative" in onboarding).
   * ONLY components/story uses it: the opening, the hands-on scenes, the exam
   * ticket and the finish. Everything else stays calm (calmMotion.test.ts).
   */
  story: {
    settle:  { damping: 14, stiffness: 180 },  // a part arrives with one small overshoot
    land:    { damping: 16, stiffness: 200, overshootClamping: true }, // the cap: it lands, never sinks in
    bell:    { damping: 4, stiffness: 120 },   // the bell swings and dies down
    clapper: { damping: 3.4, stiffness: 150 }, // looser than the bell, so it lags
    strike:  110,  // the pull before a swing
    beat:    240,  // one part following another
    travel:  420,  // Kuya Baw moving to his place, a scene changing
    flood:   560,  // the maroon disc filling or leaving the screen
    count:   720,  // the days counting up on the ticket
  },
  /**
   * Icon motion. ONLY components/icons uses it: an icon plays once when it is
   * picked or pressed, one push and a spring home, then stands still again.
   * `mass` is spelled out because Reanimated 4 assumes 4, which would ring
   * four times as long.
   */
  icon: {
    swing: { damping: 11, stiffness: 512, mass: 1 },   // hangs from a pivot and dies down (bell, tassel)
    body:  { damping: 38, stiffness: 1421, mass: 1 },  // the icon's main mass
    part:  { damping: 60, stiffness: 2527, mass: 1 },  // a small quick piece (a key, a button)
    push:    110,  // out to the pose, before the spring brings it back
    turn:    340,  // one full turn (stopwatch hand, sync arrow)
    stagger: 45,   // between layers that follow one another
    travel:  3,    // the farthest a layer goes, in units of the 24 grid
    squash:  0.1,  // the most a layer is squashed or grown
  },
} as const

/**
 * Glass chrome (tab capsule, header band, header buttons). Tiers are chosen
 * by hooks/usePlatformCapabilities and drawn by components/ui/Glass.
 * Measured on the WCAG formula, `fill` composited over bg / surface / accent
 * gives textPrimary 17.36 / 18.11 / 4.55:1 and accentText 7.81 / 8.15 / 2.05:1.
 * accentText fails over solid maroon, so a label that can float over
 * accent uses `labelOverAccent`.
 */
export const glass = {
  // Web recipe (canvas "Mobile-Navigation", .glass).
  fill:           'rgba(255,255,255,0.42)',
  backdropFilter: 'blur(24px) saturate(200%) brightness(1.04)',
  webShadow:
    'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(255,255,255,0.35), ' +
    'inset 0 0 0 1px rgba(255,255,255,0.55), 0 0 0 0.5px rgba(128,0,0,0.14), ' +
    '0 8px 32px rgba(45,10,10,0.16), 0 1px 3px rgba(45,10,10,0.08)',
  // Reduce Transparency, Android API 30 and below, no backdrop-filter: the page ground.
  opaque:         lightTheme.bg,  // #fdf4f4
  // Native materials: light only (guarded by __tests__/lightOnly.test.ts).
  iosMaterial:       'systemChromeMaterialLight',
  iosIntensity:      100,
  androidTint:       'light',
  androidBlurMethod: 'dimezisBlurViewSdk31Plus',
  androidIntensity:  90,  // lower lets the text scrolling under the bar show through
  androidBlurReductionFactor: 4,
  labelOverAccent: 'textPrimary',
  // The sign-in sheet (canvas "Sign in"): the page ground at 80% over the
  // maroon hero, frosted on web. Every label on it (textPrimary, textSecondary,
  // accentText) clears 4.5:1 even over the darkest hero shape (accentPressed);
  // see theme/__tests__/tokens.test.ts.
  sheetFill:      'rgba(253,244,244,0.80)',
  sheetBackdropFilter: 'blur(30px) saturate(180%)',
} as const satisfies { labelOverAccent: keyof typeof lightTheme } & Record<string, string | number>

// 4/8 spacing rhythm.
export const spacing = {
  xs:   4,
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  xxl:  24,
  xxxl: 32,
} as const

// Corner radii: the iOS shape scale (use with { borderCurve: 'continuous' }
// except capsule). The legacy aliases (lg, xl, xxl, pill) were removed in the
// final P4 PR; `md` (14, = button) stays only for the owner-frozen
// app/landing.tsx. `sm` (10) was split into chip 8 / field 12 in P1c.
export const radius = {
  /** @deprecated Landing only; use `button`. */
  md:   14,
  chip:    8,
  field:   12,
  button:  14,
  group:   18,   // inset grouped list
  card:    22,
  sheet:   28,
  heroSheet: 36, // the sign-in sheet over the maroon hero (canvas "Sign in")
  capsule: 999,
} as const

// Layout constants. The bottom tab bar is a flat absolute bar of `tabBarHeight`
// plus the device's bottom safe-area inset; screens should reserve
// `tabBarHeight + content gap` ABOVE the safe-area inset to avoid overlap.
// Use at call sites as: paddingBottom: insets.bottom + layout.tabBarClearance.
export const layout = {
  tabBarHeight:    64,
  tabBarClearance: 80,  // tabBarHeight + 16 gap (add insets.bottom at the call site)
  // ── iOS redesign (P1a, unused until P2c) ──
  // Floating glass capsule: 62 tall, 16 from each side, 26 above the safe area.
  tabCapsule:       { height: 62, inset: 16, bottom: 26 },
  searchCircle:     62,
  headerButton:     { visual: 40, hit: 44 },
  rowMinHeight:     44,
  iconTile:         30,
  // Content clearance under the capsule: 62 + 26 + 16 gap (add insets.bottom).
  // Replaces tabBarClearance when the capsule ships in P2c.
  capsuleClearance: 104,
} as const

export type Theme      = typeof lightTheme
export type Spacing    = typeof spacing
export type Radius     = typeof radius
export type Motion     = typeof motion
export type Glass      = typeof glass

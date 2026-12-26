/**
 * app/+html.tsx — Expo Router web HTML shell.
 *
 * This file is web-only: it injects global <head> metadata and a <style>
 * block that sets baseline behaviour for the web build.
 *
 * Notes:
 * - React <ViewTransition> is intentionally omitted — it requires React canary
 *   (experimental builds) and is out of scope for this release.
 * - sql.js (our web data layer) does NOT require COOP/COEP headers, so no
 *   Cross-Origin-* headers are set here.
 * - All RN StyleSheet-based transitions work natively via react-native-web
 *   CSS transforms; we only patch the platform layer here, not per-component.
 */
import { ScrollViewStyleReset } from 'expo-router/html'
import type { PropsWithChildren } from 'react'
import { textFontFor } from '../theme/tokens'
import { WEB_FONT_FACES, WEB_FONT_URLS } from '../theme/webFonts'
import { WEB_DESCRIPTION } from '../utils/webTitle'

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* One (light) palette: tint the mobile browser chrome to the page ground. */}
        <meta name="theme-color" content="#fdf4f4" />
        <meta name="description" content={WEB_DESCRIPTION} />
        <meta property="og:description" content={WEB_DESCRIPTION} />
        <meta property="og:site_name" content="Iskotify" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://app.iskotify.ph/icon.png" />
        {/* Add to Home Screen: the app opens on its own, without the browser bar. */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon.png" />
        <meta name="apple-mobile-web-app-title" content="Iskotify" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        {/*
         * Disable body scroll rubber-banding and reset default styles so
         * react-native-web can own the full viewport.
         */}
        <ScrollViewStyleReset />
        {/* Every page opens the local database first; fetch its engine beside the bundle, not after it. */}
        <link rel="preload" href="/sql-wasm.wasm" as="fetch" type="application/wasm" crossOrigin="anonymous" />
        {/* Before the bundle too, so the first words are already in the app's type. */}
        {WEB_FONT_URLS.map(href => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        <style dangerouslySetInnerHTML={{ __html: WEB_FONT_FACES + WEB_STYLES + BOOT_STYLES }} />
      </head>
      <body>{children}</body>
    </html>
  )
}

/**
 * Global web-only CSS injected into the <head>.
 *
 * Rules:
 *  1. color-scheme: light — the app has one (light) palette, so native form
 *     controls and scroll bars always match it.
 *  2. The text font (theme/tokens textFont, then the system stack) and
 *     antialiased font-smoothing, which prevents blurry sub-pixel rendering on
 *     macOS/Linux.
 *  3. overscroll-behavior-y: none — prevents the iOS/Android-style pull-to-
 *     refresh bounce on desktop browsers (the app manages its own scroll UX).
 *  4. prefers-reduced-motion — respects the OS accessibility setting; collapses
 *     all CSS animations and transitions to near-zero duration for users who
 *     have asked for reduced motion. react-native-web Animated calls still run
 *     JS-side but are visually instant, which is acceptable.
 */
const WEB_STYLES = `
  html {
    color-scheme: light;
  }

  body {
    font-family: ${textFontFor('web')};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    overscroll-behavior-y: none;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
`

/**
 * components/web/BootScreen.tsx, before any JavaScript runs. The hint appears
 * only when the wait is long enough to need explaining.
 */
const BOOT_STYLES = `
  @keyframes boot-slide { from { transform: translateX(-24px); } to { transform: translateX(96px); } }
  @keyframes boot-hint { from { opacity: 0; } to { opacity: 1; } }
  #boot-bar { animation: boot-slide 1.1s ease-in-out infinite alternate; }
  #boot-hint { opacity: 0; animation: boot-hint 0.3s ease-out 6s forwards; }
  @media (prefers-reduced-motion: reduce) {
    #boot-bar { animation: none; transform: translateX(36px); }
  }
`

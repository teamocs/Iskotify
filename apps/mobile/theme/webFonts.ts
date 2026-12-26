// Written by scripts/build-fonts.py. Do not edit by hand.

/** The web fonts, named by their content: preloaded by app/+html.tsx, kept offline by the service worker. */
export const WEB_FONT_URLS = [
  '/assets/fonts/bricolage-grotesque.bc74c32a4844.woff2',
  '/assets/fonts/iskotify-text.84f069799a9e.woff2',
] as const

/** The fonts, and local stand-ins scaled to match them while they load. */
export const WEB_FONT_FACES = `
  @font-face { font-family: 'Bricolage Grotesque'; font-weight: 700; font-style: normal; font-display: swap; src: url('/assets/fonts/bricolage-grotesque.bc74c32a4844.woff2') format('woff2'); }
  @font-face { font-family: 'Iskotify Text'; font-weight: 400 700; font-style: normal; font-display: swap; src: url('/assets/fonts/iskotify-text.84f069799a9e.woff2') format('woff2'); }
  @font-face { font-family: 'Bricolage Grotesque Fallback'; font-weight: 700; src: local('Arial Bold'), local('Arial-BoldMT'), local('Roboto Bold'), local('Roboto-Bold'); size-adjust: 99.21%; ascent-override: 93.74%; descent-override: 27.21%; line-gap-override: 0%; }
  @font-face { font-family: 'Iskotify Text Fallback'; font-weight: 400 500; src: local('Arial'), local('ArialMT'), local('Roboto'), local('Roboto-Regular'); size-adjust: 101.29%; ascent-override: 101.20%; descent-override: 27.15%; line-gap-override: 0%; }
  @font-face { font-family: 'Iskotify Text Fallback'; font-weight: 600 700; src: local('Arial Bold'), local('Arial-BoldMT'), local('Roboto Bold'), local('Roboto-Bold'); size-adjust: 97.40%; ascent-override: 105.23%; descent-override: 28.23%; line-gap-override: 0%; }
`

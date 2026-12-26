/**
 * Kuya Baw in moving parts, on the logo's 512 grid (assets/brand/primary.svg).
 * The eyes and nostrils are separate here (cut-outs in the logo) so he can
 * start as a plain bell, wake up and blink.
 */
export const GRID = 512

export const HORNS =
  'M256 181.5 L326 152.4 C337 148 344 154 350 162 C361 177 372 184 389 184 C421 184 441 160 441 124 C441 94 434 68 420 44 C462 68 490 110 490 156 C490 208 446 245 386 245 C342 245 306 235 256 235 C206 235 170 245 126 245 C66 245 22 208 22 156 C22 110 50 68 92 44 C78 68 71 94 71 124 C71 160 91 184 123 184 C140 184 151 177 162 162 C168 154 175 148 186 152.4 Z'

export const CAP =
  'M256 58 L386 112 L256 166 L126 112 Z M336.6 112 L256 78.52 L175.4 112 L256 145.48 Z M256 88.78 L311.9 112 L256 135.22 L200.1 112 Z M288.5 112 L256 98.5 L223.5 112 L256 125.5 Z'

export const TASSEL = 'M377 108.26 L386 112 L386 134 L392 164 L371 164 L377 134 Z'

export const EAR_RIGHT =
  'M365 263 C404 253 446 266 482 302 C448 330 408 331 369 308 Z M455 301 C431 286 406 279 380 287 C404 306 427 309 455 301 Z'
export const EAR_LEFT =
  'M30 302 C66 266 108 253 147 263 L143 308 C104 331 64 330 30 302 Z M132 287 C106 279 81 286 57 301 C85 309 108 306 132 287 Z'

/** The bell's dome and waist. */
export const FACE =
  'M256 249 C324 249 346 265 349 300 C352 330 361 349 378 367 C338 379.5 298 384 256 384 C214 384 174 379.5 134 367 C151 349 160 330 163 300 C166 265 188 249 256 249 Z'
export const EYES =
  'M335 320 C328 277 278 280 275 325 C292 310 319 309 335 320 Z M237 325 C234 280 184 277 177 320 C193 309 220 310 237 325 Z'

/** The bell's lip. */
export const MUZZLE =
  'M256 398 C301 398 343 393 382 381 C401 393 401 428 374 438 C337 449 299 452 256 452 C213 452 175 449 138 438 C111 428 111 393 130 381 C169 393 211 398 256 398 Z'
export const NOSTRILS =
  'M343 410 C325 401 302 408 297 425 C315 441 341 430 343 410 Z M215 425 C210 408 187 401 169 410 C171 430 197 441 215 425 Z'

export const CLAPPER =
  'M256 466 C278 466 298 465 316 462.5 C313 488 288 503 256 503 C224 503 199 488 196 462.5 C214 465 234 466 256 466 Z'

export const AMBER = '#E8A33D'

/**
 * The logo's one slope (22.6°): a square turned 45° and flattened to it. The
 * flattening goes on an outer view and the turn on an inner one: Android
 * cannot do both on one view and draws a tilted box instead.
 */
export const FLAT = 0.4167

/**
 * A joint on the grid, as the transform origin a layer turns or grows about.
 * Whole percents only: React Native reads "48.63%" as 63%.
 */
export const origin = (x: number, y: number) => `${Math.round((x / GRID) * 100)}% ${Math.round((y / GRID) * 100)}%`

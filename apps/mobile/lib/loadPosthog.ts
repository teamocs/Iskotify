import type { PostHog } from 'posthog-js'

/** Downloads the web analytics SDK. Its own file so tests can stand in for the import. */
export const loadPosthog = (): Promise<PostHog> => import('posthog-js').then(m => m.default)

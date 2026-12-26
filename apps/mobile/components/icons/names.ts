/** Iskotify's own icons, by what they mean. Small utility glyphs (chevrons, close, plus, check) stay Lineicons. */
export const ICON_NAMES = [
  'today', 'practice', 'explore', 'progress', 'search',
  'bell', 'sprint', 'drill', 'mistakes',
  'diagnostic', 'mock', 'book', 'subjects', 'flashcards',
  'calendar', 'school', 'scholarship', 'globe',
  'news', 'calculator', 'notebook', 'requirements',
  'crown', 'trophy', 'success', 'sync',
  'streak', 'target',
  'math', 'science', 'language', 'reading',
  'mental', 'general',
] as const

export type AppIconName = (typeof ICON_NAMES)[number]

// Pure helpers for the exam tiles on Today and the exam picker.
// No React, no DB: fully unit-testable.

// ── Acronym derivation ───────────────────────────────────────────────────────

const ACRONYM_SKIP_WORDS = new Set(['of', 'the', 'and', 'for', 'de', 'la', 'a', 'an'])

/**
 * examAcronym — the monogram text for an exam tile.
 *   1. A known blueprint acronym always wins (authoritative, e.g. "UPCAT").
 *   2. Listing titles are commonly formatted "ACRONYM – Full name…" — split on
 *      the dash and use the leading segment when it reads like an acronym
 *      (short, all caps/digits/dashes).
 *   3. Otherwise, derive initials from the significant words in the title.
 */
export function examAcronym(title: string, blueprintAcronym?: string | null): string {
  if (blueprintAcronym) return blueprintAcronym

  const dashSplit = title.split(/\s[–—-]\s/)[0]?.trim()
  if (dashSplit && dashSplit.length <= 10 && /^[A-Z0-9][A-Z0-9\- ]*$/.test(dashSplit)) {
    return dashSplit
  }

  const words = title.split(/\s+/).filter(w => w && !ACRONYM_SKIP_WORDS.has(w.toLowerCase()))
  const initials = words.slice(0, 4).map(w => w[0]?.toUpperCase() ?? '').join('')
  if (initials) return initials.slice(0, 5)

  return title.trim().slice(0, 4).toUpperCase() || '?'
}

// ── Practice availability ────────────────────────────────────────────────────

/**
 * What a student can practise for an exam right now: a timed mock (a runnable
 * blueprint), only topic review (flashcard topics tagged to the exam), or
 * nothing yet.
 */
export type PracticeAvailability = 'mock' | 'review' | 'none'

export function practiceAvailability(
  slug: string,
  runnableSlugs: readonly string[],
  reviewSlugs: ReadonlySet<string>,
): PracticeAvailability {
  if (runnableSlugs.includes(slug)) return 'mock'
  return reviewSlugs.has(slug) ? 'review' : 'none'
}

/** The small honest label for what is missing (null when the mock is ready). */
export function practiceAvailabilityLabel(a: PracticeAvailability): string | null {
  if (a === 'none') return 'Practice coming soon'
  if (a === 'review') return 'Mock exam coming soon'
  return null
}

// ── Tile-tap routing ─────────────────────────────────────────────────────────

/**
 * resolveFocusTileRoute — where an exam tile tap should navigate.
 *
 *   - A scored tile always goes to its own /practice/start/:slug chooser.
 *   - A scoreless UPCAT tile goes to the (UPCAT) diagnostic.
 *   - A scoreless exam with a runnable blueprint goes to the diagnostic naming
 *     that exam (`?exam=<slug>`), which samples that exam.
 *   - Without one, never a dead-end diagnostic (and never UPCAT questions under
 *     the student's exam): its review chooser when it has topics to review,
 *     else its listing page, which says practice is coming soon.
 *   - null while availability is not known yet (`availabilityKnown` false) and
 *     the route depends on it: the tap must wait, never guess a route.
 */
export function resolveFocusTileRoute(
  slug: string,
  hasScore: boolean,
  runnableSlugs: readonly string[],
  reviewSlugs: ReadonlySet<string> = new Set(),
  availabilityKnown = true,
): string | null {
  if (hasScore) return `/practice/start/${slug}`
  if (slug === 'upcat') return '/practice/diagnostic'
  if (!availabilityKnown) return null
  const availability = practiceAvailability(slug, runnableSlugs, reviewSlugs)
  if (availability === 'mock') return `/practice/diagnostic?exam=${encodeURIComponent(slug)}`
  if (availability === 'review') return `/practice/start/${encodeURIComponent(slug)}`
  return `/listings/${encodeURIComponent(slug)}`
}

// ── Exam picker modal options ────────────────────────────────────────────────

export interface ExamPickerOption {
  slug: string
  title: string
  acronym: string
  practice: PracticeAvailability
}

export const EXAM_PICKER_LIMIT = 9

/**
 * buildExamPickerOptions — the 3×3 exam-picker grid's contents: blueprint-backed
 * exams first (in blueprint displayOrder), then the remaining exam listings,
 * excluding anything already in Focus. Capped to `limit` (default 9).
 * `blueprintSlugs` must be the RUNNABLE blueprints; each option carries what
 * can be practised for it (see practiceAvailability).
 */
export function buildExamPickerOptions(
  examListings: ReadonlyArray<{ slug: string; title: string }>,
  blueprintSlugs: readonly string[],
  blueprintInfo: ReadonlyMap<string, { acronym: string; name: string }>,
  excludeSlugs: ReadonlySet<string>,
  limit: number = EXAM_PICKER_LIMIT,
  reviewSlugs: ReadonlySet<string> = new Set(),
): ExamPickerOption[] {
  const bySlug = new Map(examListings.map(l => [l.slug, l]))
  const ordered: string[] = []
  for (const slug of blueprintSlugs) {
    if (bySlug.has(slug) && !excludeSlugs.has(slug)) ordered.push(slug)
  }
  for (const l of examListings) {
    if (!ordered.includes(l.slug) && !excludeSlugs.has(l.slug)) ordered.push(l.slug)
  }
  return ordered.slice(0, limit).map(slug => {
    const l = bySlug.get(slug)!
    const bp = blueprintInfo.get(slug)
    return {
      slug, title: l.title, acronym: examAcronym(l.title, bp?.acronym),
      practice: practiceAvailability(slug, blueprintSlugs, reviewSlugs),
    }
  })
}

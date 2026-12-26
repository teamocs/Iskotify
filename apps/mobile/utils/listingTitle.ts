/**
 * Catalog titles are often "ACRONYM – Full official name". On screen the
 * acronym leads and the full name sits under it; screen readers always get
 * the whole title. Titles without a leading acronym stay in one piece
 * ("Provincial Scholarship Program — Province of Albay").
 */
export function titleParts(title: string): { lead: string; rest: string | null } {
  const m = /^(.{2,14}?)\s+[–—-]\s+(.+)$/.exec(title.trim())
  // An acronym: the first word carries at least two capitals (UPCAT, AdNU-CEA, ELYU).
  if (m && /^\S*[A-Z]\S*[A-Z]/.test(m[1]!)) return { lead: m[1]!, rest: m[2]! }
  return { lead: title, rest: null }
}

/** A section name without its closing aside: "Language Proficiency (English & Filipino)" → "Language Proficiency". */
export function shortSectionName(name: string): string {
  return name.replace(/\s*\([^()]*\)\s*$/, '') || name
}

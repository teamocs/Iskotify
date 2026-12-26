/**
 * Calm motion (owner feedback, 2026-10-13: "do not over transition or
 * animate it"). Across app/, components/ and hooks/:
 *  - `motion.spring.bouncy` is used ONLY by the correct-answer check
 *    (components/practice/AnimatedCheck.tsx), once;
 *  - every spring goes through a motion token (no inline damping/stiffness,
 *    which is how a bouncy one sneaks back in);
 *  - no timed animation runs longer than 340ms (motion.curve.smooth), except
 *    the skeleton's loading pulse, which is a loop, not a transition;
 *  - the tab lens springs on snappy, tab content only crossfades (no shift),
 *    and paged flows cross-fade with at most an 8pt slide;
 *  - the richer story motion (owner, 2026-12-23, onboarding only) lives in
 *    `motion.story`, which only components/story may use;
 *  - the icons' springs live in `motion.icon`, which only components/icons
 *    may use: once per press or pick, never a loop, still under Reduce Motion.
 */
import * as fs from 'fs'
import * as path from 'path'
import { motion } from '../theme/tokens'

const ROOT = path.resolve(__dirname, '..')
const DIRS = ['app', 'components', 'hooks']

function walk(dir: string): string[] {
  const out: string[] = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === 'node_modules') continue
      out.push(...walk(p))
    } else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
      out.push(p)
    }
  }
  return out
}

const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
const FILES = DIRS.flatMap(d => walk(path.join(ROOT, d)))
  .map(p => ({ rel: path.relative(ROOT, p).split(path.sep).join('/'), src: strip(fs.readFileSync(p, 'utf8')) }))
const read = (rel: string) => FILES.find(f => f.rel === rel)!.src

const BOUNCY_ALLOWED = ['components/practice/AnimatedCheck.tsx']
/** spring.bouncy, a destructured `bouncy` from a spring object, or spring['bouncy']. */
const BOUNCY_USE = /\bspring\.bouncy\b|\{[^{}]*\bbouncy\b[^{}]*\}\s*=\s*[\w.]*\bspring\b|\bspring\s*\[\s*['"]bouncy['"]\s*\]/
/** Loops, not transitions. */
const LONG_ALLOWED = ['components/ui/Skeleton.tsx']
const MAX_MS = 340

describe('calm motion', () => {
  it('scans the app', () => {
    expect(FILES.length).toBeGreaterThan(150)
  })

  it('spring.bouncy is reserved for the correct-answer check', () => {
    const users = FILES.filter(f => BOUNCY_USE.test(f.src)).map(f => f.rel)
    expect(users).toEqual(BOUNCY_ALLOWED)
  })

  it('the bouncy check also sees destructuring and index access', () => {
    expect(BOUNCY_USE.test('withSpring(1, motion.spring.bouncy)')).toBe(true)
    expect(BOUNCY_USE.test('const { bouncy } = motion.spring')).toBe(true)
    expect(BOUNCY_USE.test('const { snappy, bouncy: pop } = spring')).toBe(true)
    expect(BOUNCY_USE.test("motion.spring['bouncy']")).toBe(true)
    expect(BOUNCY_USE.test('withSpring(1, motion.spring.snappy)')).toBe(false)
  })

  it('every spring uses a motion token, never an inline damping / stiffness', () => {
    const inline = FILES.filter(f => /\b(?:damping|stiffness)\s*:\s*\d/.test(f.src)).map(f => f.rel)
    expect(inline).toEqual([])
  })

  it(`no timed animation runs longer than ${MAX_MS}ms`, () => {
    const long: string[] = []
    for (const f of FILES) {
      if (LONG_ALLOWED.includes(f.rel)) continue
      for (const m of f.src.matchAll(/\bduration\s*:\s*(\d+)/g)) {
        if (Number(m[1]) > MAX_MS) long.push(`${f.rel}: ${m[0]}`)
      }
    }
    expect(long).toEqual([])
  })

  it('the tab lens springs on snappy (no sideways bounce); bar morphs are short timings', () => {
    const bar = read('components/navigation/FloatingTabBar.tsx')
    expect(bar).toMatch(/lensIndex\.value\s*=\s*withSpring\(focusedIndex,\s*motion\.spring\.snappy\)/)
    expect(bar).not.toMatch(/withSpring\([^)]*motion\.spring\.smooth/)
    expect(bar).toMatch(/motion\.duration\.bar/)
  })

  it('tab content only crossfades, no shift or scale', () => {
    const layout = read('app/(tabs)/_layout.tsx')
    expect(layout).not.toMatch(/'shift'/)
    expect(layout).toMatch(/animation:\s*isDesktopWeb\s*\?\s*'none'\s*:\s*'fade'/)
    expect(layout).toMatch(/duration:\s*motion\.duration\.fade/)
    // Desktop web has no tab animation, so it gets no transition spec either.
    expect(layout).toMatch(/isDesktopWeb\s*\?\s*null\s*:\s*\{\s*transitionSpec/)
  })

  it('the collapsed large title only fades (no translateY)', () => {
    const header = read('components/navigation/LargeTitleHeader.tsx')
    expect(header).not.toMatch(/translateY/)
  })

  it('paged flows cross-fade with a short slide, never a spring', () => {
    const page = read('components/ui/PageTransition.tsx')
    expect(page).not.toMatch(/withSpring/)
    expect(page).toMatch(/motion\.duration\.page/)
  })
})

describe('story motion (onboarding only)', () => {
  const story = FILES.filter(f => f.rel.startsWith('components/story/'))
  const STORY_USE = /\bmotion\.story\b|\{[^{}]*\bstory\b[^{}]*\}\s*=\s*motion\b|\bmotion\s*\[\s*['"]story['"]\s*\]/

  it('motion.story is used by components/story and nowhere else', () => {
    const users = FILES.filter(f => STORY_USE.test(f.src)).map(f => f.rel)
    expect(users.length).toBeGreaterThan(0)
    expect(users.filter(u => !u.startsWith('components/story/'))).toEqual([])
  })

  it('only onboarding shows the story', () => {
    const importers = FILES
      .filter(f => !f.rel.startsWith('components/story/') && /from '[^']*\/story\/[^']*'/.test(f.src))
      .map(f => f.rel).sort()
    expect(importers).toEqual(['app/onboarding.tsx', 'components/onboarding/PreAssessment.tsx'])
  })

  it('no single story movement runs longer than 720ms', () => {
    const times = Object.values<unknown>(motion.story).filter((v): v is number => typeof v === 'number')
    expect(Math.max(...times)).toBeLessThanOrEqual(720)
  })

  it('whatever starts a spring or a loop knows about Reduce Motion', () => {
    const blind = story
      .filter(f => /\bwith(?:Spring|Repeat)\(/.test(f.src) && !/\breduceMotion\b/.test(f.src))
      .map(f => f.rel)
    expect(blind).toEqual([])
  })
})

describe('icon motion (components/icons only)', () => {
  const ICON_USE = /\bmotion\.icon\b|\{[^{}]*\bicon\b[^{}]*\}\s*=\s*motion\b|\bmotion\s*\[\s*['"]icon['"]\s*\]/
  const icons = FILES.filter(f => f.rel.startsWith('components/icons/'))

  it('motion.icon is used by one engine in components/icons and nowhere else', () => {
    expect(FILES.filter(f => ICON_USE.test(f.src)).map(f => f.rel)).toEqual(['components/icons/useIconSpring.ts'])
  })

  it('the icon check also sees destructuring and index access', () => {
    expect(ICON_USE.test('withSpring(0, motion.icon.swing)')).toBe(true)
    expect(ICON_USE.test('const { icon } = motion')).toBe(true)
    expect(ICON_USE.test("motion['icon']")).toBe(true)
    expect(ICON_USE.test('motion.spring.snappy')).toBe(false)
  })

  it('icons never loop', () => {
    expect(icons.filter(f => /\bwithRepeat\b/.test(f.src)).map(f => f.rel)).toEqual([])
  })

  it('no timed part is longer than the budget, and springs assume unit mass', () => {
    const { push, turn, stagger, swing, body, part } = motion.icon
    for (const ms of [push, turn, stagger]) expect(ms).toBeLessThanOrEqual(MAX_MS)
    for (const s of [swing, body, part]) expect(s.mass).toBe(1)
  })
})

describe('motion token budget', () => {
  // Damping ratio ζ = c / (2√k) for unit mass: ≥ 0.75 shows no visible overshoot.
  const zeta = (s: { damping: number; stiffness: number }) => s.damping / (2 * Math.sqrt(s.stiffness))
  it('snappy and smooth are near critically damped and clamp any overshoot', () => {
    expect(zeta(motion.spring.snappy)).toBeGreaterThanOrEqual(0.75)
    expect(zeta(motion.spring.smooth)).toBeGreaterThanOrEqual(0.75)
    expect(motion.spring.snappy.overshootClamping).toBe(true)
    expect(motion.spring.smooth.overshootClamping).toBe(true)
  })
  it('every timed duration is within the budget', () => {
    for (const ms of Object.values(motion.duration)) expect(ms).toBeLessThanOrEqual(MAX_MS)
    expect(motion.curve.smooth.duration).toBeLessThanOrEqual(MAX_MS)
  })
})

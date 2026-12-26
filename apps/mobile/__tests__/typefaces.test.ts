import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { displayFontFor, iosTextStyles, nativeTabLabel, systemFontFor, textFontFor } from '../theme/tokens'
import { WEB_FONT_FACES, WEB_FONT_URLS } from '../theme/webFonts'

// The app draws in two typefaces, and only through the text roles of
// theme/tokens.ts: Bricolage Grotesque Bold (titles, scores) and Iskotify Text,
// our subset of IBM Plex Sans (everything else). scripts/build-fonts.py builds
// them. This guard keeps any other font out, and keeps the files, the native
// config, the web page and the roles in step with one another.

const root = path.join(__dirname, '..')
const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8')
const SOURCE_DIRS = ['app', 'components', 'hooks', 'theme', 'utils', 'services', 'db', 'contexts', 'lib']

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === '__mocks__' || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) out.push(full)
  }
  return out
}

const files = SOURCE_DIRS.flatMap(d => sourceFiles(path.join(root, d)))
const offenders = (pattern: RegExp, ...allowed: string[]) => files
  .map(f => path.relative(root, f).split(path.sep).join('/'))
  .filter(f => !allowed.includes(f) && pattern.test(read(f)))

const DISPLAY = 'Bricolage Grotesque'
const TEXT = 'Iskotify Text'
const TTF = {
  'BricolageGrotesque-Bold.ttf': { family: DISPLAY, weight: 700 },
  'IskotifyText-Regular.ttf': { family: TEXT, weight: 400 },
  'IskotifyText-Medium.ttf': { family: TEXT, weight: 500 },
  'IskotifyText-SemiBold.ttf': { family: TEXT, weight: 600 },
  'IskotifyText-Bold.ttf': { family: TEXT, weight: 700 },
} as const

/** The few facts these tests need, read straight from a font file. */
function readFont(file: string) {
  const b = fs.readFileSync(path.join(root, 'assets', 'fonts', file))
  const table: Record<string, number> = {}
  for (let i = 0; i < b.readUInt16BE(4); i++) table[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16)
  const names: Record<number, string> = {}
  const name = table.name!
  for (let i = 0; i < b.readUInt16BE(name + 2); i++) {
    const at = name + 6 + i * 12
    const start = name + b.readUInt16BE(name + 4) + b.readUInt16BE(at + 10)
    names[b.readUInt16BE(at + 6)] = Buffer.from(b.subarray(start, start + b.readUInt16BE(at + 8))).swap16().toString('utf16le')
  }
  const upm = b.readUInt16BE(table.head! + 18)
  return {
    // iOS groups weights by the typographic family (16), or the plain one (1).
    family: names[16] ?? names[1], names,
    weight: b.readUInt16BE(table['OS/2']! + 4),
    lineHeight: (b.readInt16BE(table.hhea! + 4) - b.readInt16BE(table.hhea! + 6)) / upm,
  }
}

describe('type comes only from the roles', () => {
  it('scans the mobile source', () => {
    expect(files.length).toBeGreaterThan(100)
  })

  it.each([
    ['Outfit', /Outfit/],
    ['Lexend', /Lexend/],
    ['@expo-google-fonts', /@expo-google-fonts/],
    // The retired `fonts` export of theme/tokens: imported, or used as `fonts.x`.
    ['the retired fonts token', /import\s*\{[^}]*\bfonts\b[^}]*\}\s*from\s*['"][^'"]*theme\/tokens['"]|(?<![\w.$])fonts\.(heading|headingSemi|headingReg|body|bodyMedium|bodySemi)\b/],
    // The fonts are in the app already; loading them would hold up the first screen.
    ['a font loaded at startup', /\buseFonts\b|from ['"]expo-font['"]/],
    // Neither typeface has italics here, and iOS would pick a weight at random.
    ['italics', /fontStyle\s*:\s*['"]italic/],
  ])('no source file mentions %s', (_label, pattern) => {
    expect(offenders(pattern)).toEqual([])
  })

  it('sets no literal fontFamily, and names the typefaces only in theme/', () => {
    expect(offenders(/fontFamily\s*:\s*['"`]/)).toEqual([])
    expect(offenders(/['"`](Bricolage Grotesque|Iskotify Text)/, 'theme/tokens.ts', 'theme/webFonts.ts')).toEqual([])
  })

  it('every text field takes its type from a role', () => {
    const fields = offenders(/<TextInput$|<TextInput\s/m)
    expect(fields.length).toBeGreaterThan(5)
    expect(fields.filter(f => !read(f).includes('iosTextStyle('))).toEqual([])
  })

  it('does not depend on a Google font package', () => {
    const pkg = JSON.parse(read('package.json'))
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    expect(deps.filter(d => d.startsWith('@expo-google-fonts/'))).toEqual([])
    expect(deps).toContain('expo-font')
  })

  it('gives titles and scores the title font, and everything else the text font', () => {
    const display = Object.entries(iosTextStyles).filter(([, s]) => s.fontFamily === DISPLAY).map(([role]) => role)
    expect(display).toEqual(['largeTitle', 'title1', 'title2', 'numeric', 'numericLg'])
    for (const [role, s] of Object.entries(iosTextStyles)) {
      if (!display.includes(role)) expect(s.fontFamily).toBe(TEXT)
      else expect(s.fontWeight).toBe('700')
    }
    expect(nativeTabLabel.fontFamily).toBe(TEXT)
  })
})

describe('native fonts', () => {
  it.each(Object.entries(TTF))('%s says it is the family and weight the roles ask for', (file, { family, weight }) => {
    const font = readFont(file)
    expect(font.family).toBe(family)
    expect(font.weight).toBe(weight)
  })

  it('uses no reserved name, and ships both licences', () => {
    for (const file of Object.keys(TTF)) {
      const { names } = readFont(file)
      for (const id of [1, 3, 4, 6, 16]) expect(names[id] ?? '').not.toMatch(/Plex/i)
      expect(names[0]).toMatch(/^Copyright/)
      expect(names[13]).toMatch(/SIL Open Font License/)
    }
    for (const ofl of ['OFL-BricolageGrotesque.txt', 'OFL-IBMPlexSans.txt']) {
      expect(read('assets', 'fonts', ofl)).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/)
      expect(read('public', 'licenses', ofl)).toBe(read('assets', 'fonts', ofl))
    }
  })

  it('embeds every file on both platforms, each weight under its family (expo-font)', () => {
    const { plugins } = JSON.parse(read('app.json')).expo as { plugins: (string | [string, unknown])[] }
    const [, options] = plugins.find(p => p[0] === 'expo-font') as [string, unknown]
    const at = (file: string) => `./assets/fonts/${file}`
    expect(options).toEqual({
      android: {
        fonts: [DISPLAY, TEXT].map(fontFamily => ({
          fontFamily,
          fontDefinitions: Object.entries(TTF).filter(([, f]) => f.family === fontFamily)
            .map(([file, { weight }]) => ({ path: at(file), weight })),
        })),
      },
      ios: { fonts: Object.keys(TTF).map(at) },
    })
    const shipped = fs.readdirSync(path.join(root, 'assets', 'fonts')).filter(f => f.endsWith('.ttf'))
    expect(shipped.sort()).toEqual(Object.keys(TTF).sort())
  })

  // The font's own line height covers every accent and tail. 0.1pt is rounding: body is 22 for 22.1.
  it.each(Object.entries(iosTextStyles))('%s has a line tall enough for its font', (_role, s) => {
    const file = Object.keys(TTF).find(f => TTF[f as keyof typeof TTF].family === s.fontFamily)!
    expect(s.lineHeight + 0.11).toBeGreaterThanOrEqual(s.fontSize * readFont(file).lineHeight)
    expect(s.lineHeight / s.fontSize).toBeLessThanOrEqual(1.4)
  })
})

describe('web fonts', () => {
  const html = read('app', '+html.tsx')

  it('names each file by its content, so a year in the cache is safe', () => {
    const dir = path.join(root, 'public', 'assets', 'fonts')
    expect(fs.readdirSync(dir).map(f => `/assets/fonts/${f}`).sort()).toEqual([...WEB_FONT_URLS].sort())
    for (const url of WEB_FONT_URLS) {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'public', url))).digest('hex')
      expect(url).toContain(`.${hash.slice(0, 12)}.woff2`)
      expect(WEB_FONT_FACES).toContain(`src: url('${url}') format('woff2')`)
    }
    const cached = (JSON.parse(read('vercel.json')).headers as { source: string; headers: { value: string }[] }[])
      .find(h => h.headers.some(x => x.value.includes('immutable')))!
    for (const url of WEB_FONT_URLS) expect(url).toMatch(new RegExp(`^${cached.source}$`))
  })

  it('preloads both, shows text while they load, and never asks another host', () => {
    expect(html).toMatch(/WEB_FONT_URLS\.map\(href => \(\s*<link key=\{href\} rel="preload" href=\{href\} as="font" type="font\/woff2" crossOrigin="anonymous" \/>/)
    expect(html).toContain('__html: WEB_FONT_FACES + WEB_STYLES')
    expect(WEB_FONT_FACES.match(/font-display: swap/g)).toHaveLength(WEB_FONT_URLS.length)
    expect(html + WEB_FONT_FACES).not.toMatch(/fonts\.(googleapis|gstatic)/)
  })

  it('falls back to a local font of the same width, then to the system font', () => {
    expect(displayFontFor('web')).toBe(`'${DISPLAY}', '${DISPLAY} Fallback', ${systemFontFor('web')}`)
    expect(textFontFor('web')).toBe(`'${TEXT}', '${TEXT} Fallback', ${systemFontFor('web')}`)
    expect(html).toContain("font-family: ${textFontFor('web')};")
    const faces = WEB_FONT_FACES.split('@font-face').slice(1)
    for (const family of [DISPLAY, TEXT]) {
      expect(faces.filter(f => f.includes(`font-family: '${family}';`))).toHaveLength(1)
      const stand = faces.filter(f => f.includes(`font-family: '${family} Fallback';`))
      expect(stand.length).toBeGreaterThan(0)
      for (const f of stand) expect(f).toMatch(/src: local\(.*size-adjust: .*ascent-override: .*descent-override: /)
    }
  })
})

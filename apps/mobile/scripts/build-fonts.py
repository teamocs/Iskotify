#!/usr/bin/env python3
"""Builds the app's fonts from their Google Fonts sources.

    python -m venv <somewhere outside the repo>
    <venv>/bin/python -m pip install fonttools==4.69.1 brotli==1.2.1
    <venv>/bin/python apps/mobile/scripts/build-fonts.py

Titles and scores: Bricolage Grotesque Bold. Everything else: IBM Plex Sans at
400, 500, 600 and 700. "Plex" is a Reserved Font Name under the SIL Open Font
License, so our cut-down copy is called "Iskotify Text".

Writes (the same bytes every run; nothing else in the repo needs editing):
  assets/fonts/*.ttf            one file per weight, embedded in the native apps
                                by the expo-font plugin (app.json)
  assets/fonts/OFL-*.txt        both licences
  public/licenses/OFL-*.txt     the same, for the web build
  public/assets/fonts/*.woff2   the web fonts, named by their content's hash
  theme/webFonts.ts             their URLs and @font-face rules, for app/+html.tsx

Sources are downloaded from a pinned google/fonts commit and checked by SHA-256.
"""
import hashlib
import io
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from types import SimpleNamespace

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

APP = Path(__file__).resolve().parent.parent
RAW = 'https://raw.githubusercontent.com/google/fonts/'

SOURCES = {
    'display': {
        'path': 'f2b2c93db528b83e98aba39a5d17ca0decd5ca63/ofl/bricolagegrotesque/',
        'file': 'BricolageGrotesque[opsz,wdth,wght].ttf',
        'sha256': '413e7357809ddd12fd80a96a8a396de0e401638d4acd3cb3e37532f0472ac682',
        'ofl': 'OFL-BricolageGrotesque.txt',
        'ofl_sha256': '4b5a7d8f37f5602621c8a8d7358a6a2e71317e6c231c661e15aef0275d3e07ba',
    },
    'text': {
        'path': '0b58fb370093f9a9f4ff785d94405710b79de67c/ofl/ibmplexsans/',
        'file': 'IBMPlexSans[wdth,wght].ttf',
        'sha256': '3b031aa4216174205bd8471f88a49b91f093169e9e87bd5262242bc5967fe2e3',
        'ofl': 'OFL-IBMPlexSans.txt',
        'ofl_sha256': '7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da',
    },
}

DISPLAY, TEXT = 'Bricolage Grotesque', 'Iskotify Text'
WEIGHTS = {400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold'}
# Bricolage has an optical size axis; the title roles run from 22 to 34 points.
DISPLAY_AXES = {'opsz': 36, 'wdth': 100, 'wght': 700}

# What the subsets keep, where the source has it. Anything else (and any gap in
# a source) falls back to the system font, one character at a time.
UNICODES = [
    (0x20, 0x7E), (0xA0, 0x17F),        # Latin, and the accents of names here and in Europe
    (0x218, 0x21B), (0x2BB, 0x2BC), (0x2C6, 0x2DD),
    (0x300, 0x304), (0x306, 0x308), (0x30A, 0x30C), (0x327, 0x328),  # g with a tilde, and other built-up accents
    (0x391, 0x3C9),                     # Greek
    (0x2000, 0x206F),                   # dashes, curly quotes, ellipsis, primes
    (0x2070, 0x209C),                   # superscripts and subscripts
    (0x20AC, 0x20AC), (0x20B1, 0x20B1), # euro, peso
    (0x2100, 0x218F), (0x2190, 0x2195), # letterlike, fractions, arrows
    (0x2200, 0x22FF),                   # maths operators
    (0x25A0, 0x25FF), (0x2610, 0x2612), (0x2713, 0x2717),  # boxes and checks
]
# Kerning is half of the web file. It stays for the letters of English, Filipino
# and Spanish and their punctuation; Greek here is single symbols in formulas.
KERNED = [(0x20, 0x7E), (0xA0, 0xFF), (0x2010, 0x203A)]

# Average width per em of Arial, the first local fallback (and Helvetica and
# Liberation Sans, which copy it; Roboto is within a few percent), over SAMPLE.
SAMPLE = (
    'The quick answer is in the passage. Choose the letter that best completes the sentence, then check '
    'how much time is left before the exam. A student from Bicol solved 24 of 30 items in 1995.'
)
ARIAL_WIDTH = {400: 0.4462, 700: 0.4781}


def fetch(url, sha256):
    with urllib.request.urlopen(url) as res:
        data = res.read()
    found = hashlib.sha256(data).hexdigest()
    if found != sha256:
        sys.exit(f'{url}\n  is not the file this script was written for (SHA-256 {found})')
    return data


def open_font(data):
    return TTFont(io.BytesIO(data), recalcTimestamp=False)


def characters(ranges):
    return [c for first, last in ranges for c in range(first, last + 1)]


def cut(data, axes):
    """The font at these axis values, with only the characters and features the app draws with."""
    font = open_font(data)
    options = subset.Options()
    options.hinting = False
    options.name_IDs = ['*']
    options.notdef_outline = True
    options.recalc_timestamp = False
    # On top of the defaults (kerning, marks, ligatures, fractions): figures of one width.
    options.layout_features = [*options.layout_features, 'tnum']
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=characters(UNICODES))
    subsetter.subset(font)
    trim_kerning(font)
    return instancer.instantiateVariableFont(font, axes)


def trim_kerning(font):
    """KERNED only. The one-width figures are left out too, so a running clock never shifts."""
    cmap, gpos = font.getBestCmap(), font['GPOS'].table
    kept = {cmap[c] for c in characters(KERNED) if c in cmap}
    kern = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex}
    for i in kern:
        lookup = gpos.LookupList.Lookup[i]
        lookup.SubTable = [st for st in lookup.SubTable if st.subset_glyphs(SimpleNamespace(glyphs=kept))]
        lookup.SubTableCount = len(lookup.SubTable)


def rename(font, family, weight, copyright_line):
    """Names one weight the way iOS and Android group a family: 16/17 carry the full family."""
    style = WEIGHTS[weight]
    basic = style in ('Regular', 'Bold')
    ps_name = f'{family.replace(" ", "")}-{style}'
    names = font['name']
    version = names.getDebugName(5)
    # Kept: 5 version, 8-12 makers, 13/14 licence, and a variable font's axis labels.
    # The source's own names all go.
    variable = 'fvar' in font
    names.names = [n for n in names.names if n.nameID in (5, 8, 9, 11, 12, 13, 14) or (variable and n.nameID > 255)]
    for n in names.names:
        n.string = n.toUnicode().replace('IBMPlexSans', family.replace(' ', ''))
    values = {
        0: copyright_line,
        1: family if basic else f'{family} {style}',
        2: style if basic else 'Regular',
        3: f'{version};{ps_name}',
        4: f'{family} {style}',
        6: ps_name,
        10: 'A subset for the Iskotify app, built by apps/mobile/scripts/build-fonts.py.',
    }
    if not basic:
        values |= {16: family, 17: style}
    for name_id, value in values.items():
        names.setName(value, name_id, 3, 1, 0x409)
    os2 = font['OS/2']
    os2.usWeightClass = weight
    os2.fsSelection = (os2.fsSelection & ~0b1100001) | (0x20 if weight == 700 else 0x40 if weight == 400 else 0)
    font['head'].macStyle = 1 if weight == 700 else 0
    # The style table still lists the source's instances by name.
    if not variable and 'STAT' in font:
        del font['STAT']


def average_width(font):
    cmap, widths = font.getBestCmap(), font['hmtx']
    return sum(widths[cmap[ord(c)]][0] for c in SAMPLE) / len(SAMPLE) / font['head'].unitsPerEm


def fallback_face(family, font, arial, css_weight, sources):
    """A local font scaled to our font's width and height, so the swap moves nothing."""
    scale = average_width(font) / ARIAL_WIDTH[arial]
    upm, hhea = font['head'].unitsPerEm, font['hhea']
    pct = lambda v: f'{v * 100:.2f}%'
    return (
        f"@font-face {{ font-family: '{family} Fallback'; font-weight: {css_weight}; "
        f"src: {', '.join(f'local({s!r})' for s in sources)}; size-adjust: {pct(scale)}; "
        f'ascent-override: {pct(hhea.ascent / upm / scale)}; '
        f'descent-override: {pct(-hhea.descent / upm / scale)}; line-gap-override: 0%; }}'
    )


def save(font, path, flavor=None):
    font.flavor = flavor
    font.save(path)
    return path


def main():
    native, web = APP / 'assets' / 'fonts', APP / 'public' / 'assets' / 'fonts'
    licenses = APP / 'public' / 'licenses'
    for folder in (native, web, licenses):
        folder.mkdir(parents=True, exist_ok=True)
        for old in [*folder.glob('*.ttf'), *folder.glob('*.woff2')]:
            old.unlink()

    data, notice = {}, {}
    for key, src in SOURCES.items():
        base = RAW + src['path']
        data[key] = fetch(base + urllib.parse.quote(src['file']), src['sha256'])
        ofl = fetch(base + 'OFL.txt', src['ofl_sha256'])
        notice[key] = ofl.decode('utf-8').splitlines()[0].strip()
        for folder in (native, licenses):
            (folder / src['ofl']).write_bytes(ofl)

    # Native: one static file per weight.
    display = cut(data['display'], DISPLAY_AXES)
    rename(display, DISPLAY, 700, notice['display'])
    save(display, native / 'BricolageGrotesque-Bold.ttf')
    text = {}
    for weight, style in WEIGHTS.items():
        text[weight] = cut(data['text'], {'wdth': 100, 'wght': weight})
        rename(text[weight], TEXT, weight, notice['text'])
        save(text[weight], native / f'IskotifyText-{style}.ttf')

    # Web: the title font, and one variable file for the four text weights.
    variable = cut(data['text'], {'wdth': 100, 'wght': (400, 400, 700)})
    rename(variable, TEXT, 400, notice['text'])
    faces, urls = [], []
    for font, family, slug, css_weight in (
        (display, DISPLAY, 'bricolage-grotesque', '700'), (variable, TEXT, 'iskotify-text', '400 700'),
    ):
        out = io.BytesIO()
        save(font, out, 'woff2')
        name = f'{slug}.{hashlib.sha256(out.getvalue()).hexdigest()[:12]}.woff2'
        (web / name).write_bytes(out.getvalue())
        urls.append(f'/assets/fonts/{name}')
        faces.append(
            f"@font-face {{ font-family: '{family}'; font-weight: {css_weight}; font-style: normal; "
            f"font-display: swap; src: url('{urls[-1]}') format('woff2'); }}"
        )
    regular = ['Arial', 'ArialMT', 'Roboto', 'Roboto-Regular']
    bold = ['Arial Bold', 'Arial-BoldMT', 'Roboto Bold', 'Roboto-Bold']
    faces += [
        fallback_face(DISPLAY, display, 700, '700', bold),
        fallback_face(TEXT, text[400], 400, '400 500', regular),
        fallback_face(TEXT, text[600], 700, '600 700', bold),
    ]

    (APP / 'theme' / 'webFonts.ts').write_text('\n'.join([
        '// Written by scripts/build-fonts.py. Do not edit by hand.',
        '',
        '/** The web fonts, named by their content: preloaded by app/+html.tsx, kept offline by the service worker. */',
        'export const WEB_FONT_URLS = [', *(f"  '{u}'," for u in urls), '] as const', '',
        '/** The fonts, and local stand-ins scaled to match them while they load. */',
        'export const WEB_FONT_FACES = `', *(f'  {f}' for f in faces), '`', '',
    ]), encoding='utf-8', newline='\n')

    for path in [*sorted(native.glob('*.ttf')), *sorted(web.glob('*.woff2'))]:
        print(f'{path.stat().st_size / 1024:6.1f} KB  {path.relative_to(APP).as_posix()}')


if __name__ == '__main__':
    main()

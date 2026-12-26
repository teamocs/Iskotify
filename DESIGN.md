# Iskotify Design System

Two surfaces, two implementations, one visual language: **Refined Maroon**.

| Surface | Implementation | Source of truth |
|---|---|---|
| `apps/admin` — admin console + landing page | Tailwind classes | [`packages/ui/tailwind-preset.js`](packages/ui/tailwind-preset.js) |
| `apps/mobile` — Expo React Native app | `StyleSheet` + `useTheme()` | [`apps/mobile/theme/tokens.ts`](apps/mobile/theme/tokens.ts) |

They are deliberately separate files — a Tailwind preset cannot drive React Native
`StyleSheet`. Both products are **light-only**: one palette each, no dark mode,
no theme setting (the mobile guard is `apps/mobile/__tests__/lightOnly.test.ts`).
Keep the *palette intent* aligned; do not try to merge the files.

---

## The rule that matters

**Never write a raw colour value in a component.** Not `text-[#6e6e73]`, not
`color: '#4ade80'`. Every colour comes from a token.

This is not style preference. Both classes of bug below shipped in this codebase
and were found by the September 2026 accessibility audit:

- `#aeaeb2` was the defined `text-tertiary` token and measured **2.21:1** — a WCAG
  AA failure baked into the system, reproduced across 58 call sites including
  10px table headers.
- Mobile screens hard-coded `#4ade80` / `#f87171` / `#fbbf24`, leftovers from a
  since-removed dark palette, which rendered at **1.54–2.77:1** on the light ground.

A hard-coded colour cannot re-theme and cannot be audited. A token can be both.

---

## Web tokens (`packages/ui/tailwind-preset.js`)

### Text ramp

Every step clears **4.5:1 on all three backgrounds the system paints on**
(`#ffffff`, `surface-2 #f5f5f7`, `surface-3 #fafafa`), so any step is safe for
small text anywhere without re-checking.

| Class | Hex | white | f5f5f7 | fafafa |
|---|---|---|---|---|
| `text-ink` | `#1d1d1f` | 16.83 | 15.46 | 16.12 |
| `text-ink-muted` | `#55555a` | 7.41 | 6.81 | 7.10 |
| `text-ink-subtle` | `#6e6e73` | 5.07 | 4.66 | 4.86 |
| `text-ink-inverse` | `#ffffff` | — | on maroon: 10.95 | |

**There is deliberately no fourth, lighter step.** Nothing above `#6e6e73` can
reach 4.5:1 on `#f5f5f7`, so a lighter token would be one that is illegal to use
for body copy. De-emphasize with weight, size, or spacing instead.

### Brand and surfaces

`maroon` (`#800000`, 10.95:1 on white) · `maroon-light` (`#a00000`) ·
`maroon-dim` / `maroon-mid` tints · `surface` / `surface-2` / `surface-3` ·
`sidebar` (`#1d1d1f` in the preset; the admin console overrides it to the light `#fafafa`, see below).

### Status colours — three roles, and picking wrong is a contrast bug

```
DEFAULT   text or icon on a plain surface, and as a fill behind white text
strong    text on that status's own `soft` tint
soft      a tint used as BACKGROUND ONLY
```

`strong` exists because a 10% tint costs roughly 0.2–0.5 of contrast ratio — enough
to drop `success` and `warning` below 4.5:1. Measured worst case across white and
`surface-2`:

| Token | DEFAULT | on plain | `strong` | on own tint | white text on DEFAULT |
|---|---|---|---|---|---|
| `success` | `#15803d` | 4.61 | `#166534` | 5.75 | 5.02 |
| `warning` | `#b45309` | 4.61 | `#92400e` | 5.71 | 5.02 |
| `danger` | `#b91c1c` | 5.94 | `#991b1b` | 6.47 | 6.47 |
| `info` | `#1e40af` | 8.01 | `#1e3a8a` | 8.08 | 8.72 |

```jsx
<span className="bg-success-soft text-success-strong">Active</span>   {/* correct */}
<span className="bg-success-soft text-success">Active</span>          {/* 4.39:1 — fails */}
```

### Type and shape

**Fonts.** The landing page keeps `font-heading` Outfit · `font-body` Lexend, both
self-hosted via `next/font` in [`apps/admin/app/layout.tsx`](apps/admin/app/layout.tsx),
which sets the `--font-heading` / `--font-body` variables the preset reads. The
**admin console draws in the system font** (2026-10, P5): the `.admin-type` scope in
`globals.css` re-points both variables to
`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif`.
It is applied by `AdminShell`, the admin login, the admin 403, and the `Dialog` /
`Drawer` portals (they mount on `<body>`, outside the shell). Do not remap the
preset's families globally, and do not add `.admin-type` to a landing file
(`app/__tests__/fonts.test.tsx` guards both). Do **not** add a `<link>` to
fonts.googleapis.com; it re-introduces a render-blocking request. The mobile app
has its own two typefaces, Bricolage Grotesque and Iskotify Text, self-hosted as
well (see the mobile type section).

**iOS text styles** (additive; the stock `text-xs…` scale stays): `text-large-title`
34/41 · `title-1` 28/34 · `title-2` 22/28 · `title-3` 20/25 · `headline` 17/22 semibold ·
`body` 17/22 · `callout` 16/21 · `subhead` 15/20 · `footnote` 13/18 · `caption` 12/16.
The admin console keeps `text-ui` 13/20 for table and nav density.

**Radii.** Legacy `sm 10 · md 16 · lg 22 · pill 980`, plus role radii `chip 8` (nav
rows, segmented track, small controls) · `field 12` · `button 14` · `group 18` (cards,
table frames, inspector) · `card 22` (dialogs) · `sheet 28` · `capsule 9999` (CTA
capsules). Shadows `sm` and `card`.

**Motion.** `ease-snappy` `cubic-bezier(.2,.9,.25,1)` for small state changes,
`ease-smooth` `cubic-bezier(.32,.72,0,1)` for things that travel; `duration-200`
(micro), `duration-280` (standard), `duration-480` (full-screen entrances).

**Glass.** `glass` (a preset plugin utility, the only home of its rgba values):
white at 72% with `blur(20px) saturate(180%)` and an inset bottom hairline. It falls
back to solid white under `@supports not (backdrop-filter)` and under
`prefers-reduced-transparency: reduce` (repeated in `globals.css`). Used for the admin
Topbar and the landing header and its phone menu. A `glass` element is the containing
block of its fixed descendants, so never put a fixed overlay inside one.

### Global floor (`apps/admin/app/globals.css`)

- `:focus-visible` paints a 2px maroon ring on every focusable element for
  keyboard users only. Components may override, never remove.
- `.sr-only` + `focus:not-sr-only` back the skip link in the root layout.
- `prefers-reduced-motion` cuts animation to ~0 but keeps transitions at 120ms,
  so state changes stay perceptible rather than snapping invisibly.
- `prefers-reduced-transparency` turns every `glass` layer solid.

---

## Admin console (`apps/admin`)

The console is a desk tool used every day by Review Masters Bicol content staff.
It is tuned for **density, speed and the keyboard**, in the light theme only.
Maroon marks **one primary action per screen**. Everything else is secondary
or ghost. Built in phases A1 (primitives, sidebar, Inbox home) and A2 (every
page moved onto them).

### Admin tokens (`apps/admin/tailwind.config.ts`, extending the preset)

The ratios below are WCAG contrast values computed from the hex values. For
alpha tokens they are computed after compositing over white.

| Class | Value | Role | Measured |
|---|---|---|---|
| `bg-maroon-hover` | `#660000` | hover and pressed state on maroon fills | white on it 13.42 |
| `bg-surface-hover` | `#f3f3f5` | row hover, ghost-button hover | `ink-subtle` on it 4.58 |
| `bg-neutral-soft` | `rgba(0,0,0,.06)` | neutral badge, skeleton, code chip (background only) | `ink-muted` 6.50 · `ink` 14.77 |
| `bg-maroon-dim` | preset | selected row, bulk-action bar | `ink` 14.40 · `ink-muted` 6.34 · `maroon` 9.37 |
| `bg-scrim` | `rgba(0,0,0,.40)` | backdrop behind a Dialog or Drawer | none |
| `border-subtle` | `rgba(0,0,0,.08)` | hairlines between rows and around cards (decorative) | none |
| `border-strong` | `rgba(0,0,0,.16)` | edge of a secondary button | none |
| `border-control` | `#8a8a8e` | boundary of a form control | 3.44 on white, 3.16 on `surface-2` (meets the 1.4.11 3:1 minimum) |
| `text-ui` | 13px / 20px | dense UI text: tables, nav, secondary buttons | 12px (`text-xs`) is the floor |
| `shadow-overlay` | two-layer | floating layers only (Dialog, Drawer) | Cards use a border, not a shadow |
| `bg-sidebar` | `#fafafa` | the light sidebar panel (a second neutral beside the white Topbar and the `surface-2` workspace) | none |
| `sidebar-ink` / `sidebar-ink-muted` | `#1d1d1f` / `#55555a` | text on the sidebar | 16.12 / 7.10 on the background, 14.60 / 6.43 on hover, 13.76 / 6.06 on active |
| `bg-sidebar-hover` / `bg-sidebar-active` | `rgba(0,0,0,.045)` / `rgba(128,0,0,.08)` | nav row hover / current page. Active also sets `font-semibold` and a maroon icon (8.96), so it never relies on colour alone | see above |
| `bg-tooltip` / `text-tooltip-ink` / `text-tooltip-muted` | `#1d1d1f` / `#ffffff` / `#a1a1a6` | rail tooltip chip, its label, and its hint | 16.83 / 6.54 |

### Primitives (`apps/admin/components/ui`)

| Primitive | Contract |
|---|---|
| `Topbar` (`components/admin`) | A translucent sticky toolbar (`glass`, `sticky top-0`) holding the page's **only** `h1` (`text-title-3` bold, 20px). Page actions go on the right, at most one of them maroon. When the page has a search box (`[data-shortcut-search]`), a Search control appears that hands focus to it and shows its real shortcut, `/`. There is no command palette, so there is no Ctrl K hint. A page never repeats its title as an `h1` or `h2` in the body. |
| `PageBody` | The scrolling area under the Topbar. Standard gutter. `intro` takes one orienting sentence, not a heading. `width` is `full`, `wide` or `narrow`. |
| `Card` | A bordered region. Given a `title` it becomes a labelled `<section>` with an `h2` (or an `h3`). Use `flush` for full-bleed tables. Never nest cards. |
| `Button` / `IconButton` / `buttonClass` | Variants `primary`, `secondary`, `ghost` and `danger`. `loading` announces the busy state and keeps the label. `IconButton` requires a `label`, which becomes its accessible name and tooltip. |
| `Badge` | The text carries the status and the tone only reinforces it. Tones: `neutral`, `success`, `warning`, `danger`, `info`, `brand`. |
| `Field` + `controlClass` | Render-prop. Ties label↔control with `htmlFor`/`id`, and hint and error with `aria-describedby`. An error sets `aria-invalid` and `role="alert"` and sits **next to its field**. `required` sets the attribute and adds an `aria-hidden` `*`. |
| `Dialog` / `Drawer` | Modal contract: labelled, `aria-modal`, focus moved in, trapped and restored, Escape and the scrim close it. `onSubmit` turns the panel into a real `<form noValidate>`, so Enter submits and a `type="submit"` footer button is the submit; the default action is prevented. `dirty` makes every close path (Escape, scrim, ✕, and the guarded `close` passed to a `footer={close => …}` function) ask **"Discard unsaved changes?"** first, with Keep editing focused. It also arms the browser's leave-page prompt. |
| `Drawer inspector` | At `xl` (1280px) and above, a Drawer given `inspector` docks as a **non-modal** pane (`<aside data-inspector>`, labelled by its title, `rounded-group`) rendered in place, so the caller lays it out beside the list (the review queue's question editor). No scrim, scroll lock or Tab trap: the list stays usable. Focus moves in on open, Escape closes while focus is inside (a modal on top, such as the discard prompt, owns Escape), and focus returns on close if it was still in the pane. The `dirty` guard is unchanged, and a list that keeps rows clickable beside the pane must route row switches through it too (the review queue asks "Discard unsaved changes?" before switching questions). Pass `returnFocusRef` (the row's opener) so focus returns there even in Safari, which does not focus a clicked button; the modal Drawer and Dialog honour it as well. Below `xl`, and in server markup, it is the ordinary modal Drawer with the full trap contract. |
| `SegmentedFilter` | A macOS-style segmented control for a filter with **five or fewer** options: a visibly labelled WAI-ARIA radio group with one tab stop, where the arrow keys move and select (wrapping) and Home/End jump. It is either controlled (`value`/`onChange`) or syncs a URL search `param` itself (dropping `page`). The choice shows optimistically until the URL catches up, so quick arrow presses build on it. In a `DataTable`, a filter opts in with `segmented: true`; above five options it stays the `<select>` chip. |
| `DiscardChangesDialog`, `closeOrConfirm` | The same guard for full-page forms (for example Cancel on the new-flashcard page). |
| `ConfirmDialog` (`components/admin`) | Destructive yes/no, built on `Dialog` as an `alertdialog`. Cancel is focused first. |
| `DataTable` | The console's one table. Search (`q`), sort (`sort=-col`), filters, page and hidden columns (`hide=a,b`) live in the **URL**, so a view survives a refresh and can be shared; `paramPrefix` namespaces two tables on one page. Headers are human labels, the header is sticky, and sortable headers are buttons with `aria-sort`. "No data" and "no matches" are different states. `loading` shows skeleton rows. `selection` (controlled ids, `rowLabel`, `actions`) adds labelled row checkboxes, a select-all for the current page, and a bulk bar that appears only while something is selected. `columnChooser` adds a Columns disclosure; one column always stays visible. Rows are plain `<tr>`: the primary action is a real button or link in the first data cell. Toolbar: search, filters as chips (native `<select>`, with per-option counts on client tables), removable active-filter pills with **Clear all**, Columns, and a Comfortable/Compact density toggle persisted console-wide in `localStorage`. The select-all is indeterminate on a partial page; the bulk bar floats (sticky to the bottom of the view) with "N selected", the actions and **Clear selection**; `announcement` is an always-present live region. Footer: "26–50 of 312", rows per page (`size=`, client tables only; server tables keep their fixed page) and first/previous/next/last. `error` + `onRetry` replace the rows with an `ErrorBanner` and keep the toolbar. `numeric` right-aligns a column in tabular figures; `truncate` clamps to one line with the full text as its title; `hideOnMobile` drops a column below 768px. The first data column (and the checkbox) is pinned while the table scrolls sideways inside its focusable region. Rows are memoised: selecting a row re-renders that row only, provided the caller memoises `columns`. Wrap a table in `TABLE_FRAME` (no overflow clipping, so the bulk bar can stick). |
| `Table` primitives / `RowActions` | `TableRegion`, `Table`, `THead`, `Th`, `Td`, `Tr` (in `Table.tsx`) are what `DataTable` is built from; tables that cannot be a `DataTable` (the question-bank editor grid, the guide's column references, a topic's cards) use them directly. `RowActions` is the row's overflow menu (WAI-ARIA menu button: arrows, Home/End, Escape returns focus). The one frequent action stays inline (Resolve, Approve, Dismiss, Publish); secondary and destructive ones go in the menu, danger last. Give an item a `name` ("Delete Scholar A") when the row must be named. |
| `EmptyState` / `ErrorBanner` | An empty state says what belongs here and how it gets here. A failed query renders `ErrorBanner` (`role="alert"`), **never** an empty list. |
| `Icon` / `Kbd` | One inline icon set: 24-unit grid, 1.75 stroke, `currentColor`, decorative by default. No emoji or Unicode glyphs as icons. The one exception is the ✓ glyph that marks a correct answer next to its colour, backed by screen-reader text. |
| Sidebar (`components/admin/{Sidebar,SidebarContent,MobileSidebar,RailTooltip}`) | Grouped `<nav aria-label="Admin">`, current page `aria-current="page"`. Rows are 32px with `rounded-chip` hover and active fills; counts are tabular pills, and the Review queue's (`badgeTone: 'brand'` in `lib/nav/adminNav`) is the maroon pill. Collapses to a 56px icon rail with **Ctrl/Cmd+B** or the Collapse row (visible key hint); the state persists in the `admin_sidebar` cookie that the layout reads, so the first paint is right. In the rail, items keep sr-only labels and show a fixed-position tooltip on hover **and** focus (Escape dismisses). **No native `title` tooltips anywhere in the sidebar.** The nav scrolls in `.sidebar-scroll` (globals.css): thin, transparent thumb until hover/focus, edge fade when there is more. Below `md` the same content is a focus-trapped drawer. Queue counts stream in from `lib/admin/navBadges` (head counts only). |
| `useFocusTrap` + `trapStack` | Overlays can stack (a Drawer with a discard prompt on top). Only the topmost trap reacts to Escape and Tab. |

### Page rules

- Every route under `app/admin` renders `Topbar` (the `h1`), then `PageBody`, then
  `Card` sections or a `DataTable`.
- Home (`InboxView`) leads with stat tiles per queue group, which are sums of the
  real counts. Only a fully loaded group shows an exact number (and only then may
  zero look all-clear). A partial sum shows as a floor ("5+", "Some counts
  unavailable"), and a dash shows when none loaded. Never an invented zero. Below them is a
  "Needs attention" table of every queue in fixed order, which a `SegmentedFilter`
  (`?queues=Content|Inbox`) narrows.
- `app/admin/error.tsx` is the route error boundary. It names the failure, offers
  **Try again** (`reset`) and **Back to Home**, and shows the error digest as a
  reference.
- Bulk status changes (reported questions, bug reports, feedback) call the same
  per-item route for each selected id. They report one summary toast, name any
  partial failures, clear the selection and call `router.refresh()`.

### Enforcement

`apps/admin/lib/__tests__/noRawColours.test.ts` scans `app/admin/**` and
`components/{admin,ui,flashcards}/**`. It fails on arbitrary colour classes
(`-[#…]`), on raw `#rrggbb`/`#rgb` inside string literals, and on the stock
`gray-*`, `slate-*` and `purple-*` palettes. Exceptions go in its `ALLOWED` list
with a reason, and an entry that no longer matches anything fails as well. The
landing page (`components/landing`) and the email template (`lib/email`) are out
of scope.

**Landing header** (`components/landing/Nav.tsx`, the only landing file the iOS
redesign touches; the rest of the landing content is frozen): a 52px `glass` strip.
The logo and wordmark sit left, the four section links are centred (14px, ink at 88%,
44px targets), and a 32px maroon `rounded-capsule` "Start studying" sits right.
Below `md`, a two-line menu button (`aria-expanded`/`aria-controls`) opens a
full-screen frosted menu (`role="dialog"`, `aria-modal`, labelled "Menu"; the page
behind is `inert`). Its first control is a visible 44px "Close menu" button, because
`aria-modal` hides the header toggle from screen readers and phones have no Escape key. It has 28px semibold links that fade and rise in a stagger
(`motion-safe` only) and the CTA at the bottom. Escape closes it, focus moves in and
returns, Tab stays inside, page scroll locks (`position: fixed` at the saved offset,
so iOS Safari holds too), and a link click closes it
(`components/__tests__/Nav.test.tsx`).

---

## Mobile Design System (`apps/mobile`)

The mobile app runs on phones (native), tablets (native and web), and the web build. The design system lives in `apps/mobile/theme/tokens.ts` and is consumed through `useTheme()` — never import `lightTheme` directly in a screen. There is one palette (the light theme); the app has no dark mode and no theme setting.

### Tokens: colours and typography

Reach tokens through `useTheme()`:

```tsx
const { theme: t } = useTheme()
const s = useMemo(() => StyleSheet.create({
  label: { ...iosTextStyle('footnote', t.textSecondary) },
}), [t])
```

`Theme = typeof lightTheme`: adding a key to the palette makes it available on
every screen through `useTheme()`.

#### Colour roles

**Text layers** (measured WCAG contrast, worst-of `#fdf4f4` / `#ffffff`):

| Role | Contrast | Usage |
|---|---|---|
| `textPrimary` | 16.75 | Primary body text, labels |
| `textSecondary` | 8.72 | Secondary text, hints, muted labels |
| `textTertiary` | 5.09 | Disabled, very subtle text |
| `textInverse` | — | Text/icons on maroon fills (44pt+ targets use `accentText` instead) |

**Surfaces and backgrounds**:
- `bg` — page background (`#fdf4f4`, warm maroon tint)
- `surface` / `surface2` — cards, raised panels, interactive states
- `surfaceRaised` — modal sheets/dialogs (opaque white)
- `surfaceSubtle` — skeleton loaders, dividers
- `border` — card and control edges
- `inputBorder` — form-control boundary (text fields, pickers), non-text 3:1: 3.48 bg · 3.76 surface · 3.09 surface2

**Brand and status** — named by function, not colour:
- `accent` + `accentText` — primary interactive elements (maroon `#800000`)
- `accentSurface` — soft background tint (10% opacity)
- `accentStrong` — opaque maroon for filled pills, badges, active tabs
- `accentBorder` — accent control borders (meets 3:1 non-text contrast on both surfaces)
- `accentPressed` — hover/pressed fill (`#5c0000`)
- `success` / `successSurface` / `successStrong` + `successBorder` — status colours, measured for readability
- `danger` / `dangerSurface` / `dangerStrong` + `dangerBorder`
- `warning` / `warningSurface` / `warningStrong` + `warningBorder`

**Elevation**: `shadowSm` (1px 3px, soft) and `shadowMd` (deeper, cards), both a warm maroon tint.

**Scrim** (full-screen overlay dimming, media viewer): `scrim` (dark, so the media is the only bright thing on screen) and `scrimControl` (icons on the scrim).

**One palette**: the app is light-only regardless of the phone's setting — `app.json` sets `userInterfaceStyle: "light"`, the status bar is dark-on-light, and the web build declares `color-scheme: light`. Do not add a dark variant (owner decision, 2026-09).

#### Type roles: `<Text role>` and `iosTextStyle()`

The iOS text roles (Apple HIG sizes at the default content size). The floor is **12pt**.

| Role | Size / line | Weight | Use case |
|---|---|---|---|
| `largeTitle` | 34/41 | 700 | Page titles (the h1) |
| `title1` | 28/34 | 700 | Big section or dialog titles |
| `title2` | 22/28 | 700 | Section titles |
| `title3` | 20/26 | 600 | Card titles, sub-headings |
| `headline` | 17/22 | 600 | Row titles, button labels |
| `body` | 17/22 | 400 | Reading text |
| `callout` | 16/21 | 400 | Supporting text |
| `subheadline` | 15/20 | 400 | Secondary lines, row subtitles |
| `footnote` | 13/18 | 400 | Captions under groups, hints (600 for a label) |
| `caption` | 12/16 | 400 | Badges, metadata |
| `numeric` / `numericLg` | 22/28, 34/41 | 700 | Tabular numbers (scores, timers) |

```tsx
<Text role="body" color={t.textSecondary}>Your primary text</Text>
<Text style={[iosTextStyle('footnote', t.textSecondary), weight('600')]}>Label</Text>
```

The legacy `textStyle()` API (display, title, titleSm, bodySm, label, button…) was retired in the final P4 PR. Six styles (`title`, `headline`, `titleSm`, `body`, `bodySm`, `caption`) remain, deprecated and fixed at their old system-font values, only for the owner-frozen `app/landing.tsx`; `typography` / `typo` are gone. `__tests__/iosLanguageComplete.test.ts` keeps them out of every other file.

**Typefaces.** Two families, set only by the roles above (`theme/tokens.ts`):

- **Bricolage Grotesque Bold** (`displayFont`): `largeTitle`, `title1`, `title2`, `numeric`, `numericLg`. It has one weight, 700. The titles are tracked -0.01em; numbers are not, and use its tabular figures.
- **Iskotify Text** (`textFont`): everything else, at 400, 500, 600 and 700. It is our subset of IBM Plex Sans, renamed because "Plex" is a reserved name. All its figures already share one width.

Every line is at least as tall as its font (1.2 x size for titles, 1.3 for text), so accents and tails never clip. Change the weight of a role with `weight()`, which sets only `fontWeight`; never set a `fontFamily` or a `fontSize`. There are no italics. A character neither font has (such as ⁺ ⁻ ⇌ ∠) is drawn in the system font.

Files: `python apps/mobile/scripts/build-fonts.py` builds everything from pinned Google Fonts sources (setup at the top of the script): `assets/fonts` (native, embedded by the `expo-font` plugin in `app.json`, so nothing loads at startup and a font change needs a new build), `public/assets/fonts` (web, named by content, 75 KB budget for both) and `theme/webFonts.ts` (`@font-face` rules, with local stand-ins scaled to match so the page barely moves). Guard: `__tests__/typefaces.test.ts`.

The owner-frozen `app/landing.tsx` keeps its own text in the system font.

#### Spacing and radius

**4/8 spacing rhythm** (all in pt):

| Token | Value | Usage |
|---|---|---|
| `xs` | 4 | Tight gaps (icon + text) |
| `sm` | 8 | Default gap between elements |
| `md` | 12 | Medium padding inside components |
| `lg` | 16 | Card padding, small gutter |
| `xl` | 20 | Section spacing |
| `xxl` | 24 | Large sections, between folds |
| `xxxl` | 32 | Full-height spacing, layout gaps |

**Radii** (pair with `borderCurve: 'continuous'` except pills/capsules; `components/ui/__tests__/continuousCorners.test.ts` guards the primitives). The iOS shape scale (P1c/P3):

| Token | Value | Usage |
|---|---|---|
| `chip` | 8 | Static chips, icon tiles, small badges and squares |
| `field` | 12 | Text fields, search, banners, small panels |
| `button` | 14 | Buttons |
| `group` | 18 | Inset grouped lists (`InsetGroup`) |
| `card` | 22 | Cards |
| `sheet` | 28 | Sheets and dialogs (in-place and routed) |
| `heroSheet` | 36 | The sign-in sheet over the maroon hero (canvas "Sign in"), on `glass.sheetFill` (the ground at 80%, frosted on web) |
| `capsule` | 999 | Pills, segmented control, filter chips, round buttons |

`sm` (10) was split into `chip`/`field` and removed. The legacy `lg`/`xl`/`xxl`/`pill` aliases were removed in the final P4 PR; `md` (14, = `button`) stays, deprecated, only for the owner-frozen `app/landing.tsx`.

#### Motion (`motion` in `theme/tokens.ts`)

Calm by default (owner feedback, 2026-10-13: "do not over transition or animate it"). Nothing overshoots except the correct-answer check, and no transition runs longer than 340ms. Animate transform and opacity only.

| Token | Native | Web | Use |
|---|---|---|---|
| `spring.snappy` | damping 34, stiffness 500, overshoot clamped | `cubic-bezier(0.25,0.9,0.3,1)` 200ms | press, segmented thumb, tab lens |
| `spring.smooth` | damping 32, stiffness 360, overshoot clamped | `cubic-bezier(0.32,0.72,0,1)` 340ms | sheets in, push, flashcard flip |
| `spring.bouncy` | damping 18, stiffness 300 | — | ONLY `AnimatedCheck` (the correct-answer check), once |
| `duration.fade` | 140ms | | tab content, bar labels, route fade |
| `duration.reduced` | 120ms | | every Reduce Motion crossfade |
| `duration.sheetExit` | 200ms | | an in-place sheet leaving |
| `duration.bar` | 260ms ease-out | | tab capsule minimize / expand, search morph |
| `duration.page` | 200ms ease-out, `pageTravel` 8pt | | onboarding steps, tour cards |

`pressScale` stays 0.97. `__tests__/calmMotion.test.ts` keeps `spring.bouncy` to AnimatedCheck, bans inline springs and caps every duration at 340ms (the skeleton's loading pulse aside). Icon springs are separate; see Icons below.

**Story motion, onboarding only** (owner, 2026-12-23: "be bold and creative"). `components/story` is the one place with richer movement: Kuya Baw is a jointed drawing (`KuyaBaw` + `useKuya`: ring, nod, cheer, wake), the maroon `Stage` floods in from the bell and drains away to the form, and the student plays the scenes (ring for dates, answer, tick a checklist). The same stage returns once for the exam ticket. Rules, held by the same test:

- Its springs and timings are `motion.story`, used by no other folder; no movement is longer than 720ms.
- Transform and opacity only. Nothing blocks: Skip is up as soon as the stage is (about a second and a half) and every scene passes with one tap.
- Reduce Motion shows the same content standing still, with a 120ms fade.
- A ticket counts days only to an announced date that is still ahead. Otherwise it says the date is to follow.

### Icons

Iskotify draws its own animated icons for the things a student knows by name: tabs, practice modes, subjects, schools, news, results. The names are in `apps/mobile/components/icons/names.ts`. Small utility glyphs (chevrons, close, plus, gear) stay Lineicons.

- Draw one with `<AppIcon name size color />`. Parts with an `icon` prop (`IconTile`, `InsetRow`, `GlassIconButton`, `ListingCard`) take a name too. An icon is always decorative: the control or text beside it says what it is.
- From 24 up it is drawn in depth: a solid piece, a see-through pane in front, light from the top. Below 24 it is flat two-tone with thin gaps. Both come from one `color`, so the same drawing works on white, on maroon and in grey.
- It moves once, never in a loop: a tab when it is picked (`usePlayWhen`), a header button when it is pressed (`usePlayOnPress`), a hero icon as it appears (`play="mount"`). Icons in rows and lists stay still. Reduce Motion keeps them all still.
- At rest an icon is one plain `Svg`. Its moving layers exist only while it plays.
- The logo's 22.6° diamond appears only where it belongs: the graduation cap's board, the compass needle, a book's cover, the crown's jewel.

**To add an icon**

1. Add its name to `names.ts`. TypeScript then asks for a drawing.
2. Draw it in `artwork.ts` on the 24 grid with a 2-unit margin, in two to four layers, using the helpers in `shapes.ts` (corners of 2 or 3, strokes of 1.75 to 2). Give each part a tone (`back`, `front`, `face`, `ink`, `cut`), never a colour.
3. Give it one movement the real object would make: a `pose` to be pushed to and a spring (`swing`, `body` or `part`). At most 3 units of travel and 10% of squash, and never a squash and a turn on one layer.
4. Look at it at 96, 24 and 18, in maroon on white, white on maroon and grey. If it needs its label to be understood at 18, draw it again.

`components/icons/__tests__/icons.test.tsx` checks the drawings and the playing. The springs are `motion.icon`, which only `components/icons` may use (`calmMotion.test.ts`).

### Responsive layout

Three window-size breakpoints (Material 3):
- **compact** < 600 (phones, portrait tablets)
- **medium** 600–1023 (landscape tablets)
- **expanded** ≥ 1024 (desktop web, landscape large tablets)

Use `useBreakpoint()` to get the current class; `breakpointForWidth(width)` for pure mapping.

#### Layout dimensions

**Gutters** (horizontal page padding, responsive):
- compact: 16 (spacing.lg)
- medium: 24 (spacing.xxl)
- expanded: 32 (spacing.xxxl)

**Content max-widths**:
- `reading` — 720 (single-column, readable prose measure)
- `wide` — 1040 (two-column dashboards, grid-heavy screens)

**Tab bar**: a floating glass capsule, 62pt tall, 16pt from each side, 26pt above the bottom safe-area inset. Screens using tabs reserve `layout.capsuleClearance` (104pt = 62 + 26 + 16 gap) plus the inset (`Screen tabBarInset`, `ScreenScroll`, Explore's grids, `AnalyticsDashboard`). `layout.tabBarClearance` is retired from screens.

#### Layout primitives

| Component | Purpose | Breakpoint handling |
|---|---|---|
| `<Screen>` | Safe area + themed ground + responsive gutter + centered content column (non-scrolling) | Accepts `width="reading"` or `"wide"` |
| `<ScreenScroll>` | Scrolling variant; wraps children at a max-width on web medium/expanded | Same width control; handles tab bar clearance |
| `<TwoColumn primary secondary>` | Side-by-side on expanded (3:2 flex ratio); stacked on compact/medium | Uses `columnCount(bp)` to decide layout |

Example responsive screen:

```tsx
<Screen width="wide" tabBarInset>
  <TwoColumn
    primary={<PrimaryPanel />}
    secondary={<SecondaryPanel />}
  />
</Screen>
```

### Primitives catalogue

| Component | Purpose | Accessibility |
|---|---|---|
| `Button` | Maroon fill (primary, ONE per screen), outlined (secondary), text-only (ghost), danger tint. Sizes sm/md/lg all ≥ 44pt. 14pt continuous corners, headline label, settles to 0.97 on press (`PressableScale`); primary turns `accentPressed` while pressed. | `accessibilityRole="button"`, `accessibilityLabel`, `aria-disabled` |
| `Card` | Bordered surface with optional elevation. Optionally pressable. | `accessibilityRole="button"` if `onPress`, optional `accessibilityLabel` |
| `Badge` | Small pill tag for status/tone. Tone names theme keys: `accent`, `neutral`, `success`, `warning`, `danger`. Label required. | Decorative or status label |
| `Chip` | Static tag (non-interactive); `FilterChip` is an interactive toggle with radio/checkbox semantics. | `FilterChip` uses `aria-checked` / `aria-selected` (not `accessibilityState`) |
| `Avatar` | Initials in maroon circle (6.19:1). Pressable version ≥ 44pt. Fallback to user icon. | Decorative circle via `decorative` helper; optional pressable label |
| `ProgressBar` | Linear progress (0–1). | `accessibilityRole="progressbar"`, `accessibilityValue` |
| `InsetGroup` / `InsetRow` | iOS inset grouped list: rows on one 18pt surface panel, a footnote header (a heading) and footer. A row is ≥ 44pt (`minHeight`), takes a 30pt `IconTile`, title/subtitle, and a value, custom node, Switch or chevron; hairline separators inset to the text, none under the last row. | Pressable rows are `button` (or `link`) named "title, subtitle", value as `accessibilityValue`; a switch row is one switch (the whole row toggles) named by the title with the subtitle as hint |
| `ListRow` | Compact list item with optional leading icon, two text lines, optional trailing. Now an `InsetRow` (same props). | Pressable with `accessibilityRole="button"` if interactive |
| `SegmentedControl` | Capsule track with a sliding white thumb (spring.snappy; jumps under Reduce Motion), haptic tick on change. ≥ 44pt. | `radiogroup` / `radio` with `aria-checked` (no tab panel); roving tabindex, Left/Right, Home/End and Space on web |
| `SearchField` | Search input: 12pt field radius, `inputBorder` edge, 44pt "Clear search" button, optional visible label. | Named by its label or `accessibilityLabel` |
| `SectionHeader` | Section title with optional trailing action. | `role="heading"` via `<Text accessibilityRole="header">` |
| `Sheet` | In-place modal panel (use it for forms with inputs): 28pt corners, glass header, slides in on spring.smooth and out over 200ms before unmounting (crossfade both ways under Reduce Motion); a centred dialog from medium widths up. Routed sheets use `sheetRouteOptions()` (iOS formSheet, detents 0.5 / 1, grabber, 28pt; Android a full page that slides up, because scrolling inside its formSheet does not raise it; web a push). Pad the top safe area unless `hasSheetEdge()`. | `role="dialog"`, `aria-modal="true"`, `aria-label` |
| `EmptyState` / `ErrorState` | Feedback states when lists are empty or errors occur (loading uses `Skeleton`). | Clear messaging |
| `PageTransition` | A paged flow's page change (onboarding steps, tour cards): a 200ms ease-out crossfade with at most an 8pt slide (never a spring); a 120ms crossfade under Reduce Motion. | Transform and opacity only |
| `InfoBanner` | Top-of-screen alert/notification. | `role="alert"` if notifying of an error or state change |

### Navigation

Four top-level destinations (redesign M2, direction C, 2026-09):
- **Today** — daily plan, entrance exam focus, next step
- **Practice** — mocks, drills, due cards, estimator
- **Explore** — schools, exams, scholarships, courses, news & dates
- **Progress** — readiness analytics, trends, per-subject accuracy

Each lives at a route: `/`, `/practice`, `/explore`, `/progress`.

**Floating tab bar** (`components/navigation/FloatingTabBar.tsx`; Android, iOS until P2b, and web below 1024): a `Glass variant="bar"` capsule with the four tabs (icon + 12pt label, active in `accentText` on an `accentSurface` lens that slides on `spring.snappy` (no sideways overshoot), others `textPrimary`) and a separate 62pt glass search circle 12pt to its right. Web caps the capsule at 560 and centres it.
- *Minimize on scroll*: scrolling down past 140pt collapses the capsule to a 62pt pill with the active icon (a "Show tab bar, {Tab} selected" button); only the focused screen moves it, and the bottom overscroll bounce does not count as scrolling up; scrolling up, being within 80pt of the top, a tab change or tapping the pill expands it. Every tab scroll view feeds `TabBarScrollContext` (`Screen`, `ScreenScroll`, `ExploreGrid`, `AnalyticsDashboard`).
- *Search morph*: on Search, the capsule becomes a 62pt "Back to {tab}" circle and the search circle widens into the bottom search field (shared with the screen via `components/search/searchQuery`), riding above the keyboard (keyboard-controller `KeyboardStickyView`).
- Haptic selection tick on a tab change only; re-pressing the current tab scrolls it to the top; `tabPress` and `defaultPrevented` are respected. The minimize / expand and search morphs are a 260ms ease-out with a 140ms label crossfade; tab content only crossfades (140ms, no shift). Reduce Motion: the lens jumps and the morphs are a 120ms crossfade.
- Android glass: each tab scene sits in its own `BlurTargetView` (`SceneBlurTarget` via the navigator's `screenLayout`); the bar, rendered after the scenes, passes the focused scene's ref to `<Glass>`. API 31+ blurs; API 30 and below stays opaque `#fdf4f4`.

**Large titles** (`components/navigation/LargeTitleHeader.tsx`): `TabHeader` and `TodayHeader` render a 34/41 bold large title. On screens whose header scrolls (`Screen headerScrolls`, a header inside the scroll content, or Progress via `AnalyticsDashboard header` + `useBandScrollY`; Explore keeps a fixed header for now) it collapses into a 17pt semibold inline title on a `Glass variant="header"` band with a 24pt bg→transparent fade, hidden from assistive tech until collapsed. `GlassIconButton` is the round glass header control (40pt disc, 44pt target, label required).

**Sidebar** (expanded web ≥ 1024): persistent left sidebar with four destination links plus a Search row (aria-current="page" on the active one), Profile at the bottom (avatar + name, pressable to open profile detail), Settings link.

**Profile access**: avatar in every tab header opens profile detail view (`app/profile/index.tsx`, a root route, not a tab: a formSheet with detents 0.5 / 1 on iOS, a full page on Android and web). On web sidebar, Profile is a destination link at the bottom.

**Search** (`app/(tabs)/search.tsx`, `/search`): federated search over the on-device catalog (schools, scholarships, entrance exams). It is a tab route but not one of the four destinations: `SEARCH_DESTINATION` is drawn as the bar's own search control. Results name a deadline and official site only when the catalog holds one.

**Legacy route redirects** (deep links, notifications; root-level routes, same URLs): `/listings` → Explore, `/updates` → Explore, `/analytics` → Progress.

### Accessibility rules — mobile-specific

The system enforces these at every layer:

**Touch targets**: 44pt minimum (`minHeight: 44` on pressables, or `hitSlop` for icons). Buttons and all controls meet this.

**Font scaling**: `maxFontSizeMultiplier={2}` on user-facing text (body copy, labels, badge text), capping at 2x for accessibility users who set large fonts. Navigation and dense UI may use 1.4x.

**Keyboard focus** (web only): react-native-web's `Pressable` reports `focused` in the style function. The `focusRing(color, focused)` helper from `a11y.ts` returns a 2pt outline only when focused **and** the last input was a keyboard (tracked via `keyboardModality` state) — not on mouse clicks (the `:focus-visible` heuristic).

**aria-* attributes instead of accessibilityState**: react-native-web 0.21 ignores the `accessibilityState` prop, so use:
- `aria-checked` for checkboxes (e.g., `<Pressable aria-checked={selected} />`)
- `aria-selected` for radios and grid cells
- `aria-expanded` for collapsibles
- `aria-disabled` for locked/disabled controls

**Decorative content**: use the `decorative` helper (spreads `importantForAccessibility: 'no-hide-descendants'`, `accessibilityElementsHidden: true`, `aria-hidden: true`) on purely visual wrappers (initials circles, icons, dividers, backdrops).

**Reduced motion**: `useReducedMotion()` returns true when the OS asks for it. Components swap animations for static states or instant cuts (e.g., a pulse becomes a static ring; a slide fades instantly).

**Accessibility state labels**: never rely on colour alone. Selections and toggles carry `aria-checked` / `aria-selected`; status badges include a text label.

### Screen layouts

Each screen leads with one thing, and folds what a student does not need yet.

- **Today**: tiles. The next step first, then one tile per exam (countdown and score), the streak and "Add an exam". The plan is folded; past dates never show.
- **Practice**: the mock exam as a ticket, four quick starts, then subjects with their icons.
- **Mock start, listing**: the main action sits in `<Screen footer>`; requirements and section lists are folded with their count on show.
- **Results**: the score ring, "Review" first, the longer explanation behind "About this score".
- **Progress**: exam rings lead, then the insight, week dots and folded sections.
- **Long exam names**: `titleParts()` leads with the acronym and sets the full name under it. Screen readers always get the whole title. `shortSectionName()` drops a closing aside in the exam's top bar.

### One Next Step — UX principle

Every screen shows **one primary maroon action** per screen (the "next step"). This is the student's most important action right now.

Secondary actions use `secondary` or `ghost` variants. If multiple destructive actions exist, use the `danger` variant for the most likely one.

Status scores (progress, accuracy, rankings) use **neutral colours** (`surface` / `textSecondary`) — never status colours (green/red). Scores are facts, not judgments. Verdict colours (success/danger/warning) are reserved for actionable feedback (e.g., "Question flagged", "Retry available").

### Guard tests

One guard per redesigned area:
- `apps/mobile/__tests__/typefaces.test.ts` — type: the two families come only from the roles; the font files, native config, web page and line heights agree; no other font, literal `fontFamily` or italics
- `apps/mobile/app/(tabs)/__tests__/m2DesignTokens.test.ts` — Today, Progress, Profile; since the iOS P4 Today PR also no legacy role names (`textStyle`, `typo`, `titleSm`, `bodySm`…) and no fixed `height:` anywhere in `components/home`, and no `typo.*` / `fontSize` in `components/calendar`. The one allowed uppercase is Today's date eyebrow (owner spec, 2026-10-13).
- `apps/mobile/__tests__/englishOnly.test.ts` — English only (brandbook §6): no Taglish ("Tara… natin", "Kaya mo", "Tapos na", "Salamat"…) anywhere in app/, components/, utils/, services/ and hooks/, outside the tagline and the frozen landing page
- `apps/mobile/__tests__/noScareCopy.test.ts` — app-wide voice (brandbook §5–6): no "behind" as status text, no "only N … left" or "N days left" (outside an allowlisted neutral label), no emoji in `app/`, `components/`, `utils/`, `services/` (notifications) and `hooks/`
- `apps/mobile/components/explore/__tests__/designLint.test.ts` — Explore, listings, schools, career
- `apps/mobile/components/practice/__tests__/practiceAreaTokens.test.ts` — Practice, exam runner, results, notes, estimator
- `apps/mobile/app/__tests__/m2RestDesignTokens.test.ts` — first run, auth, settings and info pages; since the iOS P4 remaining-screens PR also onboarding, sign-in, the guest diagnostic, consent, the tour, subject detail, the overlays and the primitives they use: no legacy type API or retired role names, no legacy radius keys, no raw `Modal` (the Sheet primitive aside) and no fixed `height:` on a text container
- `apps/mobile/__tests__/iosLanguageComplete.test.ts` — repo-wide (app/, components/, hooks/): no `textStyle()` or retired role name, no `typo.`/`typography.`, no `fontSize:` literal, no `Modal` imported from react-native, and no readiness/accuracy/score badge whose tone follows its value, no legacy radius alias and no fixed `height:` on a text container, outside a printed five-entry allowlist (the frozen landing page; the Sheet primitive, passage reader, figure zoom and estimator disclaimer for Modal only). The allowlist never grows
- `apps/mobile/app/__tests__/m3AppScreensDesign.test.ts` — M3: practice choosers and runners, notes, subjects, estimator, requirements, scholarship profile, results tracker and their shared components; also requires every listed screen to lay out through `Screen` / `TwoColumn` / `useBreakpoint`, and every tab's web refresh control to be icon-only on phones

Each enforces the same rules on the files it scans:
- No raw hex colours (`#rrggbb`) or `rgba()` literals — all colours from `useTheme()` tokens
- No hand-set `fontSize` — all type from the iOS roles (`<Text role>` / `iosTextStyle()`)
- No uppercase via `.toUpperCase()` or CSS `text-transform: uppercase` (sentence case only)
- No emoji or Unicode icon glyphs (›, ‹, ▲, ▼, ✕, ✓, ＋, ↪, ⚠) — use an icon: ours by name (`AppIcon`), or a Lineicon for a small utility glyph

A new screen joins the guard for its area (or gets its own) when it is redesigned.

---

## Accessibility floor

Non-negotiable on both surfaces. Mobile-specific rules are in the Mobile Design System section above (touch targets, keyboard focus, aria-* attributes, decorative helper, reduced motion).

**Web (admin console)**
- Every form control has an accessible name: a `<label htmlFor>` paired with a
  matching `id`, or an `aria-label` that repeats the visible label text verbatim
  (WCAG 2.5.3 — the accessible name must contain the visible one).
- A placeholder is **not** a name.
- Required fields carry the `required` attribute; the visual `*` is
  `aria-hidden="true"` so a screen reader does not read "asterisk".
- Errors use `role="alert"` and are wired with `aria-describedby` + `aria-invalid`.
- Overlays that hide content use `inert` while closed. `opacity-0` and
  `pointer-events-none` leave everything inside in the tab order.
- Modal panels: `role="dialog"`, `aria-modal="true"`, a name, focus moved in on
  open, focus restored on close, Escape to dismiss, and Tab trapped inside.
- Decorative illustrations are `aria-hidden="true"`. The landing hero's phone
  mockup is the reference case — ~40 text fragments that are a picture of the app,
  not content.

**Mobile (apps/mobile)**
See the Mobile Design System section for touch targets (44pt minimum), keyboard focus rings (web only, tracked via input modality), aria-* attributes (checked/selected/expanded/disabled, not accessibilityState), the `decorative` helper, and `useReducedMotion()` support.

---

## Verifying a change

```bash
# Web: types, then confirm the classes you used actually compiled.
cd apps/admin && npx tsc --noEmit && npx next build
grep -o '\.text-ink-subtle{[^}]*}' .next/static/css/*.css

# Native
cd apps/mobile && npx tsc --noEmit && npx jest

# Mechanical UI anti-pattern scan (web only; native has no equivalent).
# Impeccable >= 4.3 ships a compiled binary and no longer has scripts/detect.mjs.
# Findings print to stderr; stdout carries --json.
~/.agents/skills/impeccable/scripts/impeccable detect apps/admin/app apps/admin/components
```

A Tailwind class that does not resolve to a token **fails silently** — Tailwind
emits nothing and the element simply has no colour. Grepping the built CSS is the
only way to be sure a new token class landed.

The detector checks anti-patterns (dated easing, overused fonts, and similar). It
does **not** check contrast — it read `#aeaeb2` on white without complaint. A clean
detector run says nothing about whether a colour is legible; compute the ratio.

`npx next build` fails at prerender without Supabase credentials in
`apps/admin/.env.local`. `✓ Compiled successfully` plus a clean type check is the
meaningful signal locally.

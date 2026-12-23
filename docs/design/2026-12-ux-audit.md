# Iskotify app: UX, component and motion audit

Date 2026-12-23. Code read: `C:/dev/OCS/isk-polish/apps/mobile` at `b835a8f8` (nothing changed). Paths below are relative to `apps/mobile`. Live guest walk: `https://app.iskotify.ph`, headless Chrome, 390x844. Screenshot names are files in this folder.

How to read the evidence:

- **Code** = read in source. **Live** = seen in the browser as a guest. **Inferred** = follows from the code but not observed running.
- Tap counts are counted from code. Typing is not counted as taps.
- Not checked: see the last section.

---

## 1. Journey map

| Journey | Files | Steps and taps | Worst friction | Missing states / accessibility | Motion now |
|---|---|---|---|---|---|
| First open, native | `app/_layout.tsx`, `app/landing.tsx` | 0 taps to landing | Update check and download hold the splash (F6); the OS notification prompt appears before the app says what it does (F7) | No "updating" state | Static splash |
| First open, web | `app/auth/sign-in.tsx`, `components/auth/WebGuestRouteGuard.tsx` | 0 | Blank pink page, then a sign-in wall (F5, F20) | No loading shell; no reason given for the redirect | `RouteFade` 140ms |
| Consent | `app/consent.tsx`, `components/consent/ConsentControls.tsx` | Age 1, terms 1, guardian 1 (minors), Continue 1 | Necessary; copy is clear | Good labels | 200ms page fade |
| Onboarding, native, no account | `app/onboarding.tsx`, `components/onboarding/*`, `app/tour.tsx` | About 10 taps plus typing to reach Today (11 for a minor), if the check and tour are skipped. Not skipped: up to 9 questions and 6 cards more | Goal step is a dead end offline (F4); no pay-off until Today (F9) | No Retry, no "decide later" | 200ms / 8pt `PageTransition`; everything else static |
| Sign in / create account | `app/auth/sign-in.tsx`, `reset-password.tsx` | Google 1, or 2 fields + 1 | Password rule printed twice (`31-signup.png`); wrong button name in reset copy (F47) | Good errors | Segmented thumb |
| Guest diagnostic (web) | `app/try.tsx`, `app/practice/diagnostic/index.tsx` | Try 1, scroll, Start 1, 30 answers + 30 Next, Review 1, Submit 1, browser confirm 1 | Start is under a 15-row list (F21); clock already running on arrival (F13) | Results do not say Reading was not tested (F22) | None |
| First practice | `(tabs)/index.tsx`, `components/home/NextStepCard.tsx`, `practice/start/[slug].tsx` | Today Start 1 (+1 on a chooser) | Third "start" in a row after check and tour (F10) | Chooser hangs if a read fails (F18) | Press scale |
| Daily practice (plan) | `components/home/TodaysPlanFold.tsx`, `practice/[topicId].tsx`, `practice/deck/[deckId].tsx` | Start 1, mode 1, N × (answer + Next), Submit | Leaving mid-quiz drops every answer without asking (F3); a plan tick cannot be undone (F27) | "Quiz" and "exam" mixed | Plan tick only |
| Mock exam | `practice/exam/index.tsx`, `practice/exam/[slug].tsx`, `components/practice/runner/*` | Practice, hero, Start: 2 to 3 | Section time-out moves you on silently (F15); no "mark for review" (F16); options can be hidden (F12) | Saved run not shown in the list (F36) | None between questions |
| Results and review | `practice/exam/[slug].tsx`, `ResultsScoreCard`, `ReviewCard` | Review 1, then scroll back up | The primary button seems to do nothing (F11) | All cards mount together | Check bounce in `ReviewCard` |
| Flashcards / due | `practice/due/index.tsx`, `components/practice/FlashcardStack.tsx` | Flip 1, grade 1, per card | No undo of a grade; "Again" does not return in the session (F26) | Hangs on a read error (F18) | Flip, rise, fade |
| Explore, scholarships, listings | `(tabs)/explore.tsx`, `listings/[slug].tsx`, `components/explore/*` | Add to Focus 3 (tab, card, Add) | No save on the card; no confirmation it was saved (F28) | Watch toggle has no error state | Disclosure is instant |
| Schools, courses, careers | `schools/*`, `career/*` | 2 to 4 | Primary button on a focused school removes it (F25) | Career screens have retry (good) | None |
| Requirements | `requirements/index.tsx` | 2 | Load failure reads as "No requirements listed yet" (F19) | No error state | None |
| Reminders | `components/home/RemindersSheet.tsx`, `services/notifications.ts` | On: bell 1, switch 1. Change hour: Profile, Settings, then 1 tap per hour | Reminders erase and overwrite each other (F2) | No path to OS settings when denied (F24) | Sheet |
| Calendar | `components/calendar/*` | Day 1, type, Save 1 | Reminder time is fixed at 12:00 PM (F31) | Day label is "Day 12" only (F30) | Sheet |
| Estimator | `estimator/{index,grades,gwa}.tsx`, `ScoreDisclaimerModal.tsx` | Disclaimer 1, Add grades 1, consent 1, 3–4 fields, Save 1 | Failed save and failed load are silent (F19) | Disclaimer cannot be backed out of (F32) | Modal fade |
| Progress | `(tabs)/progress.tsx`, `components/analytics/*` | 1 | 8+ sections and no clear next action (F33) | Trend chart has no values or axis text | None |
| Notes | `notes/*` | New note 2 (long-press 1) | Last half second of typing lost on Back (F17) | Selection only by long-press (F35) | Slide from left |
| Profile, settings | `profile/index.tsx`, `settings/*` | 1 (avatar) | Guest Sign Out erases the device (F1); "drag" does not drag (F23) | Web alerts do nothing (F29) | Lift scale |
| Upgrade | `app/upgrade.tsx` | Flag off: redirects to Profile (:244) | ₱500 fallback in code while pricing is pending (F48) | Success is a static card | None |
| Offline | All | n/a | Web: a reload offline is Chrome's own error page (`43-offline-reload.png`). A loaded guest exam does start offline (`42-offline-start.png`) | No service worker (F5) | n/a |
| Error and empty | `ui/ErrorState`, `ui/EmptyState`, `practice/SessionStates` | n/a | Mostly good; the gaps are F18 and F19 | A blocked API shows skeletons with "Getting the questions ready…" (`44-try-api-down.png`); that shot does not show whether an error follows | Skeleton pulse |

What already works and should be kept: one primary action per screen, neutral score copy, "Not quite. The answer is C. Here's why…" review tone, 44pt targets, labels and roles, autosaved mock runs with a stale-run path, consent gate for sensitive data, official source on listings, on-device search, Reduce Motion support in Sheet, tab bar, segmented control and skeleton.

---

## 2. Component inventory

Uses = number of importing files. States: **P** pressed, **D** disabled, **L** loading, **E** error/empty, **S** selected, **R** Reduce Motion.

### Foundation (`components/ui`)

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| Text | 78 | Type roles, scaling caps | Keep |
| Button | 64 | P D L | Keep. Refine: two-line labels align left (`25-results-scroll1.png`); add an optional success state |
| Pressable | 34 | P D R, focus | Keep. Use it in OptionList and PreAssessment, which bypass it |
| Screen, ScreenScroll, TwoColumn, SectionHeader, PageTitle | 34, 6, 10, 11, 13 | n/a | Keep |
| EmptyState, ErrorState | 29, 25 | E | Keep. Refine: small line illustration, one entrance |
| Skeleton | 27 | L R | Keep. Refine: match the shape of real content; `/try` uses two blank blocks |
| InsetGroup / InsetRow | 26 | P, destructive | Keep as the one row system |
| Card + ListRow | 20, 6 | P | Refine: fold into InsetGroup/InsetRow (F37) |
| Sheet | 16 | R, Back, Escape | Keep. Comments quote 220/160ms; tokens are 200/120. Add drag-to-close |
| TextField, SearchField | 11, 6 | E, focus | Keep. Hint repeats the placeholder on sign-up |
| Badge, FilterChip | 16, 10 | S | Keep |
| ProgressBar | 10 | Static | Refine: animate on first view |
| StatNumber | 5 | Static | Refine: count-up option |
| SegmentedControl | 2 | S R, haptic | Keep |
| PageTransition | 2 | R | Refine: direction-aware travel |
| Glass, GlassIconButton | 11, 7 | Fallbacks | Keep |
| InfoBanner | 4 | E | Keep |
| AppButton, PillButton, ProgressRing | 0 | n/a | **Replace / delete** (unused) |

### Navigation

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| FloatingTabBar | 2 | S R, haptic | Keep |
| LargeTitleHeader, DetailTopBar, TabHeader | 13, 29, 4 | Scroll-linked, R | Keep |
| EdgeSwipeNavigator | 2 | No visual tracking | **Replace**: follow the finger or remove (F34) |
| SidebarNav, RouteFade (web) | 1, 1 | Not read / R | Keep |
| `components/TabBar.tsx` | 0 | n/a | **Delete** |

### Onboarding and tour

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| StepShell | 1 | D L | Refine: skip label, animated progress |
| PreAssessment | 1 | No S, no undo | **Replace** with OptionList + Next (F8) |
| TourCard, TourControls, TourVisuals | 1 each | Static mocks | **Replace** visuals with motion scenes (M2) |
| WebSetupOverlay and onboarding sync gate | 1 | L, late escape | **Replace** the spinner with staged progress (M3) |
| ConsentControls, SensitiveConsentToggle, ConsentGate | 2, 2, 1 | E | Keep |

### Home

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| home/NextStepCard | 1 | L, task, done, empty | Keep first on Today. Refine: completion moment |
| practice/NextStepCard | 1 | n/a | **Replace** with one shared card (F37) |
| TodayHeader | 1 | Plain streak text | Refine (M8) |
| TodaysPlanFold | 1 | S R | Refine: undo |
| FocusExamsFold, ExamCountdowns, NewsAndDates | 1 each | E | Keep; fix the UPCAT news target (F38) |
| RemindersSheet | 1 | Denied state missing | Refine (F24) |
| RecommendedScholarships, MatchPill | 0, 1 | n/a | **Delete**, or wire in |

### Practice

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| runner/RunnerFrame | 4 | Hidden overflow | **Refine first** (F12) |
| runner/RunnerTopBar, RunnerActions | 2, 4 | Time warning only at 60s | Refine (F15, F16) |
| OptionList | 5 | S, reveal unused in sessions | Refine: press scale, haptic, reveal mode (F14) |
| QuestionCard, QuestionFigure, ExamPassage | 4, 4, 1 | R | Keep |
| QuestionGrid, QuestionNavPanel, ExamReviewSheet | 2, 4, 4 | S | Keep; add "marked" |
| ResultsScoreCard, ResultsBreakdown | 4, 3 | Static | Refine: ring fill (M5) |
| ReviewCard, runner/RunnerReview | 2, 3 | Review states | Refine: one review UI, windowed list |
| FlashcardExam | 2 | No exit guard | **Refine first** (F3) |
| FlashcardStack | 2 | R | Refine: undo, repeat, swipe |
| AnimatedCheck | 2 | R | Keep; use it in live feedback |
| SessionStates | 7 | L E | Keep; add an error variant |
| ReportQuestionModal | 3 | Not fully read | Keep |
| PracticeHero, DeckRow, QuickStartRow, PracticeSheets, SessionChooser | 1,1,1,1,3 | n/a | Refine: fewer repeated mocks (F38) |

### Explore, calendar, estimator, analytics, notes, profile

| Component | Uses | State coverage | Verdict |
|---|---|---|---|
| ListingCard, FeaturedCard, DateTile, LinkRow, LogoTile, ExploreGrid | 4,1,3,3,3,4 | L | Refine ListingCard: Save action |
| Disclosure | 2 | No motion | Refine (M7) |
| RequirementsChecklist | 3 | n/a | Keep; the screen needs the error state |
| CalendarStrip | 1 | Weak labels | Refine (F30) |
| QuickReminderForm | 2 | No time, own buttons | **Replace** with TextField/Button + time (F31) |
| MonthSheet, DateActionSheet | 1 each | Uses Sheet | Keep (skimmed) |
| ScoreDisclaimerModal | 1 | Always fades | Refine (F32) |
| WeeklyChart, TrendLineChart | 1 each | Static, no axis text | Refine (F33) |
| ExamReadinessCard, SubjectReadinessList | 1 each | n/a | Keep |
| NoteCard, NotesGrid | 3, 3 | S L E | Keep |
| UpgradeCard | 2 | n/a | Keep until pricing lands |

---

## 3. Motion inventory

### What animates today

| What | Where | Behaviour |
|---|---|---|
| Tokens | `theme/tokens.ts:183-204` | snappy 34/500, smooth 32/360, bouncy 18/300; 140/120/200/260/200ms |
| Tab change | `app/(tabs)/_layout.tsx:66-68` | 140ms fade |
| Tab lens, minimise, search | `components/navigation/FloatingTabBar.tsx:288, 301-302, 332` | 140ms fade, 260ms morph, spring |
| Large title | `components/navigation/LargeTitleHeader.tsx:118-127` | Scroll-linked; crossfade under Reduce Motion |
| Press | `components/ui/Pressable.tsx:57-61` | Scale 0.97 |
| Segmented thumb | `components/ui/SegmentedControl.tsx:64` | Spring |
| Sheet | `components/ui/Sheet.tsx:95-127` | Spring in, 200ms out |
| Onboarding / tour page | `components/ui/PageTransition.tsx:40-58` | 200ms, 8pt |
| Plan tick | `components/home/TodaysPlanFold.tsx:159-206` | Fill plus a 0.85→1 pop |
| Flashcard | `components/practice/FlashcardStack.tsx:160-194` | Flip, rise |
| Correct check | `components/practice/AnimatedCheck.tsx:15-35` | One bounce; post-session review only |
| Profile row lift | `app/profile/index.tsx:171-190` | 1.02 scale |
| Notes | `app/_layout.tsx:329`, `app/notes/index.tsx:192` | Slide from left |
| Modals | `ExamPassage.tsx:83`, `QuestionFigure.tsx:86`, `ScoreDisclaimerModal.tsx:73` | Fade; the last one ignores Reduce Motion |
| Skeleton | `components/ui/Skeleton.tsx:30-49` | 700ms loop |
| Web route | `components/web/RouteFade.tsx:17-38` | 0.25→1 fade |

### What does not animate

Question change, answer select, submit to results, score ring (`ResultsScoreCard.tsx:69-81`), progress bars (`ProgressBar.tsx:31`), both charts, day finished (`home/NextStepCard.tsx:78`), streak (`TodayHeader.tsx:126-127`), disclosure (`Disclosure.tsx:19-24`), add to focus, sync gate, all tour visuals. No layout, entering or exiting animations exist. No Lottie or Skia is installed; reanimated 4.2.1, gesture-handler, svg and haptics are.

### Proposed motion

**Decision needed first.** `__tests__/calmMotion.test.ts` caps every duration at 340ms, bans inline springs and reserves the bouncy spring for `AnimatedCheck`; `DESIGN.md:334-349` says the same and quotes the October feedback. Keep that cap for navigation and controls. Add a small named tier, for example `motion.story` (up to 900ms per beat), allowed only in a listed set of onboarding, results and completion files. Update the guard and DESIGN.md in the same change.

Shared rules: use installed libraries only (reanimated + `react-native-svg`); prefer transform and opacity, with SVG stroke only on one element at a time; no video, no Lottie; run once, never loop except loaders; never delay a tap; skip on tap; Reduce Motion shows the final frame with a 120ms fade.

| # | Moment | Motion | Teaches or confirms | Effort |
|---|---|---|---|---|
| M1 | Onboarding: exam picked | The exam tile lifts and becomes a dated card; days left count up; the official source line fades in. Exams without a confirmed date show "Date not announced yet" | The brandbook's early "wow": Iskotify tracks your dates | M |
| M2 | Tour: 6 mocks to 3 scenes | (1) a date lands on Today, (2) an answer turns into an explanation, (3) a scholarship requirement gets ticked. Each scene uses real components, 2–3 beats | What the app does, in under 10 seconds | L |
| M3 | Sync gate | The pixel carabao with a real staged bar: "Exams", "Questions", "Schools". Escape after 5s, not 15s | It is working and offline comes next | M |
| M4 | Runner | Selected option: 0.97 press, fill 120ms, light haptic. Question change: 8pt directional slide, 200ms | The answer registered; which way you moved | S |
| M5 | Results | Ring draws 700ms while the score counts; subject bars follow 60ms apart; "Focus here next" fades in last | The eye ends on the next action | M |
| M6 | Instant-feedback practice | `AnimatedCheck` on correct; calm colour change on wrong, no shake; explanation unfolds | Learning in the moment | M |
| M7 | Disclosure, review accordion | Height and opacity 200ms, chevron turns; content scrolls into view | Where the content went | S |
| M8 | Day finished | Next Step card crossfades to done, one check draws, one success haptic. Streak number ticks once | A clear, calm end to the day | S |
| M9 | Add to Focus | Button turns to a check, tab dot pulses once, toast "Added. Reminders set." with Undo | It saved, and where it lives | S |
| M10 | Flashcard grade | Card leaves toward the grade button; optional swipe; Undo returns it | What the grade did | M |
| M11 | Web first paint | Inline CSS shell: logo and skeleton | The page is not broken | S |

---

## 4. Findings

Severity: **Critical** loses data or misleads about it; **High** blocks or harms a main journey; **Medium** friction or inconsistency; **Low** polish. Effort: S under half a day, M 1–2 days, L more (my rough sizing).

### Data, onboarding and practice (highest value first)

**F1. Critical. A guest's Sign Out erases everything while promising a backup.** Code. The row is always shown (`app/profile/index.tsx:669-677`). The dialog says "Your cloud backup is safe" (:416), then `clearLocalAccountData` (`services/sync.ts:393-420`) deletes study tables, notes, labels and settings. A native guest has no cloud copy. The footer on the same screen says the opposite: "Sign out keeps your progress on this device" (:687). Fix: hide the row for guests and show "Create an account to back up"; correct the footer; if the last push fails for a signed-in student, say so before wiping. S.

**F2. High. Reminders erase and overwrite each other.** Code; replacement by identifier is inferred from Expo's behaviour.
- Note reminders share the study prefix list (`services/notifications.ts:35`), and every reschedule cancels that whole list (:147). Today reschedules when the focus list loads or changes (`app/(tabs)/index.tsx:160-163`). Note reminders are only rebuilt at a cold start (`app/_layout.tsx:273-292`), which races with that.
- Exam date and deadline of one listing use the same IDs `exam-7d/3d/1d-<slug>` (:190-240), so the later one replaces the earlier.
- Removing the last focus exam returns early (`(tabs)/index.tsx:161`), so its countdown stays scheduled.

Fix: drop `note-reminder-` from the study list, add the kind to the ID, and cancel on an empty list. Add tests. S.

**F3. High. Leaving a topic or deck quiz loses every answer.** Code. `components/practice/FlashcardExam.tsx:298` wires leave straight to `onExit`, with no confirm and no saved run. Mocks and the diagnostic do both. Fix: confirm after the first answer and reuse the saved-run store. M.

**F4. High. Onboarding's goal step is a dead end offline.** Code. Both lists come only from Supabase (`app/onboarding.tsx:200-258`); on failure the list says "No exams to show yet. Check your connection." (:668), with no Retry; Continue stays disabled at 0 picks (:644). Fix: bundle about 20 top exams, add Retry, and add "Decide later". M.

**F5. High. The web app is blank for a long time on slow data.** Live. At 700 kbps, 300ms latency and 4× CPU: first content at 25.3s, `/try` ready at 52.0s (`45-slow-5s.png` and `45-slow-15s.png` are empty pink). 1.67MB to reach sign-in, 3.32MB by `/try` ready. A reload offline is Chrome's error page (`43-offline-reload.png`). Fix: inline shell (M11), load the exam list before the question bank, split the bundle by route, cache the shell with a service worker. Shell S, rest L.

**F6. High. An update can hold the splash with no limit.** Code. The check is capped at 5s, but `fetchUpdateAsync` then runs uncapped and reloads (`app/_layout.tsx:227-240`) before `onReady()` (:264). Fix: open the app first, download in the background, apply on the next launch or by a "Restart to update" banner. S.

**F7. High. Notifications are requested before any value is shown.** Code. `app/_layout.tsx:299-300` runs on first launch, over landing. A refusal is hard to undo on Android 13+. Fix: ask right after the first exam is picked, with one line of why. S.

**F8. High. The quick check punishes a mis-tap.** Code. A tap on an option submits it (`components/onboarding/PreAssessment.tsx:46-50`); Back is gone after question 1 (`app/onboarding.tsx:487-489, 746`); up to 9 questions (:402); two progress bars stack (`StepShell.tsx:224`, `PreAssessment.tsx:32`). The skip label says "Skip this question" (`StepShell.tsx:209`) but ends onboarding (`onboarding.tsx:747`). Fix: select then Next, allow Back, one bar, cap at 5, label it "Skip the check". M.

**F9. High. Onboarding never shows the pay-off.** Code. Brandbook item 6 asks for the exam picker, then tracked deadlines as the early "wow". The flow goes from picker to quiz to a generic finish (`PreAssessment.tsx:126-135`), and the tour is six static mocks (`components/walkthrough/TourVisuals.tsx`, `tourFlow.ts:19-76`). Fix: M1 straight after the pick, then make the check optional. M for M1, L for M2.

**F10. Medium. Three "start" buttons in a row.** Code. "Start studying" (`PreAssessment.tsx:135`), six tour cards, the tour's last button (`app/tour.tsx:159`), then Today's Start. Fix: the first two should lead into the first practice; offer the tour from Today or Help. S.

**F11. High. "Review N answers" looks broken.** Code. The primary button at the bottom of results (`app/practice/exam/[slug].tsx:1078`) expands an accordion above it (:1060-1069) and does not scroll. `FlashcardExam.tsx:225-247` has the same pattern. Fix: scroll to the first mistake and move focus there; M7 for the unfold. S.

**F12. High. Answer choices can be hidden with no hint.** Code and live. Options sit in their own scroller capped at 42% of height with the indicator off (`components/practice/runner/RunnerFrame.tsx:80-88`). In one 30-question run at 390x844, one question hid the last option by 54–98px (`20-clipped-1.png`: choice D is not visible). Smaller phones and larger text will do worse (inferred). Most questions instead have a large empty gap above the options (`06-diag-q1.png`). Fix: one scroller for question and options on phones; keep the pinned layout only when all of it fits. M.

**F13. High. The clock starts before the student does, and runs after they leave.** Code and live. The diagnostic showed 29:58 on arrival; it has no start screen (`practice/diagnostic/index.tsx:187-206, 305`), nor do quick drills (`practice/upcat/[subtest].tsx:162-210`). On leaving, the copy says "Your progress is saved." (`exam/[slug].tsx:460`) or "Your answers and timer were saved" (`upcat/[subtest].tsx:548`), but the restored end time is absolute (exam :538, upcat :308, diagnostic :357), so time keeps going. Fix: a one-screen start with length and sections; pause the clock for drills and the diagnostic; for mocks say "The clock keeps running". M.

**F14. High (opportunity). No practice mode gives feedback as you go.** Code. `OptionList` has a `reveal` mode, but only review screens show outcomes, so the app's one celebratory motion is never seen while practising. Fix: make instant feedback the default for topic, deck and drill sessions, with "Exam style" as the option. M.

**F15. High. A section can time out with no visible warning or explanation.** Code. `exam/[slug].tsx:798-805` moves on silently; the 5-minute notice is for screen readers only and the clock changes colour at 60s (`RunnerTopBar.tsx:24-50, 67`). Fix: a visible 5-minute note and a "Time's up for Science. Next: Math" sheet. S.

**F16. Medium. The flag means "report", not "come back to this".** Code. `RunnerTopBar.tsx:136-143`; `exam/[slug].tsx:1105, 1174`. Exam takers expect to mark for review. Fix: flag marks and shows in the question grid; move Report to an overflow menu. M.

**F17. Medium. Notes can lose the last half second of typing.** Code. Unmount clears the 500ms autosave timer without saving (`app/notes/[id].tsx:231-240`); only archive and delete save first. Fix: save on unmount and when the app goes to the background. S.

**F18. Medium. Some screens can load forever.** Code. No visible failure path in `practice/due/index.tsx:49-98`, `practice/start/[slug].tsx:34-50`, `practice/review/[slug].tsx:64-72`, `app/notes/[id].tsx:200-219`, and the main read in `practice/[topicId].tsx` and `practice/deck/[deckId].tsx` (their only `catch` covers the due lookup). Fix: an error variant of `SessionStates` with Retry, used by all. S.

**F19. High. Some failures look like normal results.** Code.
- Requirements: a load error becomes "No requirements listed yet. Check the official site." (`app/requirements/index.tsx:120-124, 82-85`).
- Estimator grades: a failed save only logs (`app/estimator/grades.tsx:184-186`); a failed load shows an empty form (:122-126) whose Save then writes empty school type and campus (:179-182).

Fix: copy the pattern in `app/profile/scholarship-info.tsx`, which handles both. S.

### Web entry

**F20. High. Every shared link lands a guest on sign-in without a reason.** Live and code. `/listings/upcat`, `/explore`, `/help`, `/tour` and unknown addresses all go there (`33`–`41` series, `32-404.png`; `components/auth/WebGuestRouteGuard.tsx:15-27`). The free diagnostic is a text link at the bottom (`03-signin.png`). Fix: keep the target and say "Sign in to see UPCAT"; make the diagnostic a full button; consider read-only listing pages for guests. S, or L with public pages.

**F21. Medium. Start is below a 15-exam list on `/try`.** Live, `05-try-ready.png`. Fix: a pinned "Start UPCAT diagnostic" button, top 5 exams, then "More". S.

**F22. Medium. The UPCAT diagnostic promises more than it gives.** Live and code. "Up to 40 questions" and "in the exam's own sections"; the run had 30 in three sections, with no Reading, and the results do not mention that (`24-results.png`). Passage questions are excluded from this build, as `utils/diagnosticExam.ts:36-49` explains. Fix: show the real count and say "Reading is not in this check yet". S.

### Reminders, focus and profile

**F23. High. "Drag to reorder" does not drag.** Code. Only a long press lifts the row (`app/profile/index.tsx:180-190`), yet the copy says "Long-press an exam to drag it" (:207, :210, :618), and the lifted row is never released (:608). Remove has no undo (:227, :606). Fix: a real drag, or remove the copy and keep arrows. S to correct, M to build.

**F24. Medium. The reminder sheet says things that are not true.** Code. "Every day at 9:00 AM, naming your next step" (`components/home/RemindersSheet.tsx:10`), but the hour is adjustable and the body is fixed text (`notifications.ts:112-117`). When the OS has denied permission the switch flips back with no explanation (`hooks/useNotifications.ts:97-108`). No code handles a tapped notification, so a reminder only opens the app. Fix: show the real hour and let it change here; "Turn on in Settings"; open the due session or the listing on tap. M.

**F25. Medium. The main button on a school in your focus removes it.** Code. "In my focus #N" calls `removeListing` with no confirm or undo (`app/schools/[slug].tsx:538-548`). Fix: primary becomes "Practise for this exam"; removal moves to a menu with Undo. S.

**F26. Medium. Flashcards have no undo, and "Again" does not come back.** Code, `FlashcardStack.tsx:260-281`; the end screen is static (:469-506). Fix: Undo on the last grade, requeue "Again" after about five cards, M10. M.

**F27. Medium. A plan tick cannot be undone.** Code, `TodaysPlanFold.tsx:94-110`. Fix: tap again to untick, or a 5-second Undo. S.

**F28. Medium. Saving a scholarship takes three taps and gives no confirmation.** Code, `app/listings/[slug].tsx:430-441, 519-526`; the watch toggle has no error handling (:229-238). Fix: a save icon on `ListingCard`, plus M9. M.

**F29. Medium. Web alerts do nothing or look foreign.** Code and live. `Alert.alert` has no effect on web, yet Export, Import and Reorder use it (`profile/index.tsx:207, 372, 376, 383, 388`). Confirms use the browser's own box, and submitting asks twice (review sheet, then browser box). Fix: one in-app confirm Sheet and one toast; drop the second submit prompt. M.

### Calendar, estimator, progress and notes

**F30. Medium. The calendar strip is weak for screen readers and unclear by sight.** Code, `components/calendar/CalendarStrip.tsx`: label is "Day 12" (:171), three kinds of mark become one dot (:185-190), week arrows are under 44pt (:107-131), hard-coded dark-mode colours remain (:43, :50). Fix: "Saturday, December 12, 2 deadlines"; a legend; tokens. S.

**F31. Medium. Quick reminders are always at 12:00 PM.** Code, `components/calendar/QuickReminderForm.tsx:29-32, 138-146`. Choosing today after noon schedules nothing and says nothing (`notifications.ts:55`). Its buttons have no role (:116, 150, 154, 157). Fix: Morning / Noon / Evening chips plus a time, and shared Button and TextField. S.

**F32. Medium. The estimator warning cannot be left, and "Unlikely" is a verdict.** Code. Back does nothing (`ScoreDisclaimerModal.tsx:75-76`); headings at `app/estimator/index.tsx:35, 239-243`. This sits badly with the neutral-score rule. Fix: Back leaves the estimator; rename to "Above your current estimate". S.

**F33. Medium. Progress reports but does not direct.** Code. Eight or more sections, trend chart without values or axis text (`components/analytics/TrendLineChart.tsx:87-119`), history rows titled "Full mock" without the exam (`AnalyticsDashboard.tsx:325-333`). Fix: lead with one sentence and one action, label first and last points, name the exam. M.

**F34. Medium. Tab swipe gives no feedback and hides Notes.** Code. A full-screen pan with no visual tracking (`components/EdgeSwipeNavigator.tsx:56-68`); swiping right on Today opens Notes. It may fight chip rows (inferred). Fix: track the finger or remove it. M.

**F35. Low. Notes: selection only by long-press; "new" saves an empty note at once** (`app/notes/index.tsx:64-68, 83-85`). No clean-up of empty notes found. Fix: a Select button; delete empty notes on exit. S.

### Consistency and polish

**F36. Medium. The mock list hides an unfinished exam** (`app/practice/exam/index.tsx:119-137`). Fix: "Resume, 12 of 40" on the row and on Practice. S.

**F37. Medium. Parallel systems.** Two NextStepCards; three row systems (Card+ListRow, InsetGroup, a custom row in `app/subjects/[id].tsx:74-116`); two review UIs; three search entry points. Fix: one of each as screens are touched. M.

**F38. Medium. Practice and news send people to the wrong place.** Practice shows mocks three times and puts the next step lower (`app/(tabs)/practice.tsx:556-564`), with different logic from Today, so they may disagree (inferred). Any "UPCAT" news item opens the mock exam (`components/home/NewsAndDates.tsx:87-89`). Fix: one next-step source; news opens news. S to M.

**F39. Medium. Haptics are only on navigation** (`SectionRail.tsx:58, 66`, `FloatingTabBar.tsx:256`, `SegmentedControl.tsx:79`). Fix: light on answer and grade, success on submit and day done, respecting a setting. S.

**F40. Medium. Pull to refresh means different things.** Explore syncs (`explore.tsx:360-369`); Today, Practice, Progress and Profile re-read local data (`(tabs)/index.tsx:130-136`, `practice.tsx:366`). Fix: sync everywhere, with "Updated 2 min ago". S.

**F41. Medium. Long reviews may stutter on cheap phones.** Expanded sections mount all their cards (`exam/[slug].tsx:153-235`), and the runner re-renders every second (:766-777). Effect inferred, not measured. Fix: window the list; isolate the clock in its own component. M.

**F42. Low. The same grade has two ranges.** 0–100 (`estimator/grades.tsx:63`) and 75–100 (`profile/scholarship-info.tsx:116`). Fix: one validator. S.

**F43. Low. Exam words on non-exam sessions.** "Leave the exam?" and "Loading exam" on drills and mistakes (`upcat/[subtest].tsx:357, 509`), "Exit exam" on quizzes (`FlashcardExam.tsx:299`). S.

**F44. Low. Case and duplicates.** "Export Data", "Sign Out" against sentence case; feedback and legal rows appear in both Profile (:680-683) and Settings (`settings:260-270`). S. **Done**: rows read "Export data", "Import data" and "Reset app data", with the Privacy Policy and Terms changed to match (owner approved 2026-12-23).

**F45. Low. Filipino phrases against the English UI decision.** "Para sa mga Iskolar ng Bayan" on sign-in (`03-signin.png`); "Tara, simulan na natin." in the frozen landing (`landing.tsx:192`). Confirm they are intended brand lines. S. With the content reviewer for a wording check (2026-12-23).

**F46. Low. Dead code.** `ui/AppButton`, `ui/PillButton`, `ui/ProgressRing`, `components/TabBar.tsx`, `home/RecommendedScholarships` with `scholarships/MatchPill`. S.

**F47. Low. Reset copy names a button that does not exist.** "Tap Forgot password?" (`auth/reset-password.tsx:122-124`), while the button reads "Forgot?" (`sign-in.tsx:340`; `40-reset.png`). S.

**F48. Low now, High before launch. A ₱500 fallback price is in code** (`app/upgrade.tsx:263`) while pricing is pending. Fix: show no price until the store returns one. S.

### Suggested order

1. **Trust fixes, all small:** F1, F2, F6, F7, F11, F15, F17, F18, F19, F23 (copy).
2. **Practice core:** F3, F12, F13, F14 with M4 and M6.
3. **Onboarding with motion:** F4, F8, F9, F10 with M1 to M3; change the motion guard first.
4. **Web entry:** F5 shell, F20, F21, F22.
5. **Results, completion and the rest:** M5, M7 to M10, then the medium list.

---

## 5. Not checked

- Anything signed in, and the native app running: no account, device or emulator was used. Native findings are from code.
- Real frame rate, memory and battery on a budget phone. The slow-network numbers are Chrome throttling, one run.
- Notifications firing on a device, OTA update behaviour, purchases, iOS.
- A real screen reader. Labels were read in code only.
- The guest walk with Reduce Motion on, beyond one page load.
- Read only in part: `schools/course/*`, `career/country/[code].tsx`, `about`, `privacy`, `terms`, `notes/{archive,labels,trash}`, `MonthSheet`, `DateActionSheet`, `NewsDetailModal`, `SuggestDateCorrectionModal`, `TargetCoursesCard`, `SchoolPicker`, `mock-checkout`, `DeleteAccountSheet`, `web/SidebarNav`, iOS-only variants.

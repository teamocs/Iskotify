# Iskotify: what to adopt (research, 2026-12-23)

Audience: Philippine senior-high students, budget Android, limited data. Stack: Expo SDK 55, RN 0.83, Reanimated 4.2.1, web export.

**How to read the citations.** `[n]` points to the source list at the end, which gives each URL and its date. "acc." means no publication date was shown and the page was read on 2026-12-23. **NV** means not verified: I did not open a source that shows it. Nothing here comes from hands-on use of competitor apps.

**Facts about the current app that change the advice** (read from the repo):
- The app asks for notification permission at startup (`apps/mobile/app/_layout.tsx` ~line 300).
- `app.json` has no `android.adaptiveIcon.monochromeImage` and no `predictiveBackGestureEnabled`.
- An onboarding flow (consent, about, goals, check) already exists in `app/onboarding.tsx`.

---

## 1. Similar apps

Question-screen layouts are **NV** for every app: I did not view screenshots or use the apps. A blank aspect means the same.

### Global apps

| App (Play rating) | Onboarding | Daily loop, streaks, reminders | After answer and review | Paywall | Praise | Complaints |
|---|---|---|---|---|---|---|
| **Duolingo** 4.8, 52.9M [1] | Motivation and goal questions, notification opt-in, start fresh or placement test [2]. Renaming "placement test" to "check your English level" doubled take-up in Japan [3] | Streak and freezes; two freezes raised DAU 0.38% [4]. Energy drains per lesson, refills in about a day, or by ad or gems [5] | Mistake review at lesson end costs no energy [5] | Energy, ads, subscription [1][5] | Short lessons (store's own claim) [1] | Free tier "unusable" (hearts, 2024-12); too many reward screens (2026-09); gamification (2026-09) [1] |
| **Quizlet** 4.6, 931K [6] | NV | NV | Learn and Test modes make MC, T/F, fill-in from card sets [6] | Subscription gates Test; ads. Exact free limits NV | Fast memorizing [6] | A Filipino student: subscription "very expensive" (2025-07, 971 found helpful); premium not working on mobile (2026-09) [6] |
| **Brilliant** 4.6, 116K [7] | Account, explore, learning plan from assessments [8] | Streaks, reminders [8]; up to 2 "streak charges" cover missed days [9] | Guided, visual problem solving; AI tutor [7] | Daily free allowance, ads between lessons [10] | Slows you down to think [7] | Daily premium prompts (2025-10); small free allowance of "two keys"; leagues and streaks unwanted (2025-09) [7] |
| **Khan Academy** 3.9, 174K [11] | NV | Weekly streak: one skill to Proficient per week [12]; streak reminders [13] | Instant feedback, step-by-step hints [11] | None (free) [11] | Offline downloads, scratchpad (2026-11) [11] | Exercises blocked by an ad-blocker message, fixed by reinstall (2026-12) [11] |
| **Magoosh** vocab app 4.8, 99K [14]; GRE web [15] | NV | NV | Reviewer asks for a definition shown after the right answer (2026-10) [14] | 7-day money-back on GRE plans [15] | Vocabulary quizzes [14] | No word search [14] |
| **UWorld College Prep** (no Play rating; iOS 4.3, 79) [16][17] | NV | Watch, Read, Practice [16] | Detailed visual explanations, analytics, flashcards, notes [16][17] | Subscription; terms NV | NV | NV |
| **Photomath** 4.2, 3.1M [18] | NV | NV (scan and solve) | Step-by-step explanations; basic steps free [18] | Subscription for deeper help | Explains the how [18] | Moving free features behind a subscription (2023) [18] |
| **Gauth** 4.7, 2.3M [19] | NV | NV (homework help) | Answers with detailed explanations [19] | In-app purchases | Clear, short explanations (2026-10, 2026-11) [19] | NV |
| **Embibe** 5M+ installs [20] | NV | Adaptive practice, live classes [20] | NV | 7-day trial, from ₹709/month [20] | NV | NV |
| **Byju's** 3.2, 1.8M [21] | NV | NV | NV | Sold courses | NV | Service and sales problems (2020-2022) [21]. Delisted in 2025 over unpaid hosting [22]; a Play page still resolved on 2026-12-23, last updated 2024-06 [21] |

### Philippine reviewer apps (Google Play, read 2026-12-23)

| App | Scale | What it does | Paywall | Reviews |
|---|---|---|---|---|
| Mega CET Reviewer [23] | 1K+, 4.8 (6) | UPCAT, ACET, USTET, DCAT, PUPCET, PLMAT; claims 9,000+ Q&A | Developer says free, no ads (2026-08) | "So worth it", free (2026-06) |
| UPCAT Reviewer 2027 [24] | 1K+, 4.7 (18) | Offline bank, 4 subjects, mistake review, readiness score, widget | Ads; session credits extended by watching ads | **Timer far too fast** (2026-04, 2026-05); daily free credits liked (2026-07) |
| UPCAT Reviewer PH [25] | 500+, unrated | 12 sets, instant feedback, explanations | Ads | none shown |
| Prepiyo [26] | 10K+, 3.4 (40) | **Closest rival**: deadlines, scholarships, reminders, mock exams, flashcards | In-app purchases | Visible ones praise free scholarship info; one asks for arts courses (2026-06) |
| Exam.com.ph [27] | 1K+, unrated | CSE, LET, LTO focus | In-app purchases | none shown |

**Takeaways (my inference from small samples):** complaints cluster on paywalls that block practice, nagging, reward clutter and harsh timers. Praise clusters on free access, clear explanations and offline use. Local apps have very few reviews, so no leader is visible.

---

## 2. Platform components

"Reachable" means from **SDK 55**. Latest is SDK 58 (2026-10-15, RN 0.88) [35].

### Android

| Feature | Reachable on SDK 55? | Status | Low-end verdict |
|---|---|---|---|
| Expo UI (Jetpack Compose) | `@expo/ui` 55.0.17 | Changelog says **beta** [28]; v55 docs say **alpha** [29]. Stable from SDK 56 [33] | Wait. Separate native UI tree that cannot serve web |
| Horizontal floating toolbar | `@expo/ui` [30] | beta/alpha | Skip |
| Wavy progress | `@expo/ui` `LinearWavyProgressIndicator` [31] | beta/alpha | Nice, not needed; SVG does it |
| Loading indicator (shape morph) | Not in the 55.0.17 package [30]; in latest docs | NV for SDK 56/57 | Skip |
| Button group, split button, FAB menu | Not in 55.0.17 [30] | SDK 55 builds on material3 1.5.0-alpha13 [30]; AndroidX 1.5.0 shipped 2026-11-18 [32] | Skip |
| Shape morphing, motion springs | Expo UI has `Shape`; no morph API seen. Use Reanimated `withSpring` or SVG path morph [50] | stable for Reanimated springs | Springs yes; morph sparingly |
| Material 3 bottom tabs | `expo-router/unstable-native-tabs` [36] | unstable on 55; stable on 58 [35] | Try after upgrade; app has a custom tab bar |
| Live Updates / ProgressStyle | No Expo API. `expo-live-updates` (Software Mansion), 0.0.0, early development, API 36.1+ [38] | very early | **Skip for deadlines**: Google lists upcoming calendar events and alerts as inappropriate uses [37]. A running timed mock could qualify |
| Predictive back | `android.predictiveBackGestureEnabled`, default false [39] | Full screen animation needs the experimental Stack v5 from SDK 56 [33]; react-native-screens limits [40] | Leave off; if turned on, test every back handler |
| Edge-to-edge | Built in; mandatory when targeting Android 16 [28][41] | stable | Required: check insets |
| Themed icon | `monochromeImage` [39] | stable | **Do it.** One PNG. Android 16 QPR2 auto-themes icons without it [42] |
| Widgets (Glance) | Not via expo-widgets on 55. `react-native-android-widget` 0.26.1 (2026-12-04, third party) [43]. First-party Android support arrives in SDK 58 [35][44] | third party now | Good value for a deadline countdown; updates cost little data. Wait for 58 unless wanted now |

### iOS (26 and 27)

| Feature | Reachable on SDK 55? | Status | Worth it? |
|---|---|---|---|
| Liquid Glass surfaces | `expo-glass-effect`; iOS 26+, plain View elsewhere [45] | available | Only as progressive enhancement; no Android effect |
| Liquid Glass tab bar and search tab | Native tabs, `role="search"`, Xcode 26 [36] | unstable on 55 | Later, with iOS launch |
| Sheets | Form sheets adopt glass headers automatically [28] | available | Yes, free |
| Live Activities, widgets | `expo-widgets` [28][46] | **alpha** on 55; stable iOS in 56 [33] | Later |
| App Intents | `expo-app-intents` in SDK 58 [35] | not in 55 | Skip |
| iOS 27 | The Liquid Glass opt-out key is ignored when building for iOS 27+ [47]. Apps built with the iOS 27 SDK need the scene life cycle, default in SDK 58, opt-in in SDK 57 [34] | | **Plan an SDK 57/58 upgrade before an iOS release.** Whether SDK 55 can be patched is NV |

---

## 3. Motion

| Option | SDK 55 / New Architecture | Added cost | Low-end | Web |
|---|---|---|---|---|
| Reanimated 4.2.1 CSS animations and transitions | Installed; supports RN 0.83 [48] | **none** | Animate `transform` and `opacity`; many concurrent animations can drop frames [49] | Yes [51] (web runs in JS [52]) |
| Reanimated + react-native-svg | Installed | **none** | Keep path counts small | `useAnimatedProps` works. CSS animations for SVG are experimental and on by default only from **4.4**, so avoid on 4.2.1. Some geometry differs on web [50] |
| Layout entering/exiting | Installed | none | fine in small numbers | Yes, but no spring variants on web [53] |
| Shared element transitions | Experimental behind a flag in 4.2-4.7; default from 4.8, which needs newer RN and screens [54] | none | crash note on old screens [54] | NV. **Skip** |
| Lottie (`lottie-react-native` ~7.3.4 [55]) | Expo-pinned; 7.4+ needs RN 0.84 [56] | native library (size NV) plus JSON; web needs `@lottiefiles/dotlottie-react` [56], whose wasm is 1,193 KB, **479 KB gzip** [57] | NV | Yes [56] |
| Rive (`@rive-app/react-native` 0.5.20) | Needs Nitro modules, dev build [58] | native runtime (size NV); web is a separate package; wasm **377 KB gzip** (lite) to **991 KB** [57] | NV | Separate integration |
| Skia (2.4.18 pinned [55]) | Dev build | large; web CanvasKit wasm is **2.87 MB gzip** [57]; native size NV | NV | Yes, heavy |

Sizes under [57] are my own measurement of the latest npm files (gzip level 9), not the versions SDK 55 would pin.

**Recommendation: build motion onboarding with Reanimated 4.2.1 CSS animations on Views, plus react-native-svg illustrations driven by `useAnimatedProps` only where needed.** One codebase for Android and web, no new dependency, no download, no wasm, ships as JavaScript and assets. Rules: 3-4 screens, `transform`/`opacity` only, each animation plays once and ends on a readable still frame, honour reduced motion, always skippable, haptics (already installed [59]) only on taps. Test on a real low-end phone before calling it done; I have no device benchmark. If a designer later needs authored vector animation, Lottie is the fallback, lazy-loaded on web.

---

## 4. Learning-UX evidence

| Finding | Evidence | What to do |
|---|---|---|
| Testing beats restudy for retention at 2 days and 1 week, though not at 5 minutes, even while restudy feels better | Roediger and Karpicke 2006 [60] (prose, lab) | Lead with questions, not reading |
| Practice testing beats restudy and other comparisons | Meta-analyses: Adesope et al. 2017 [61], Rowland 2014 [62] (recall tests helped more than recognition) | MC is good; add some recall (flashcard "answer before reveal") |
| Practice testing and distributed practice are the two "high utility" techniques | Dunlosky et al. 2013 [63] | Core loop = short test + spaced return |
| Best review gap grows with time to the test: about 20-40% of a 1-week delay, 5-10% of a 1-year delay | Cepeda et al. 2008 [64] (facts, one review) | Schedule from days-to-exam; extrapolating to repeated reviews is inference |
| Feedback after MC raises later correct answers and reduces learning the wrong options; immediate or delayed both work | Butler and Roediger 2008 [65] | Always give feedback; in mock exams give it at the end |
| Elaborated feedback (explanation) d=0.49; right/wrong only 0.05; correct answer 0.32 | Van der Kleij et al. 2015, 40 studies [66] | **Explain every answer**, including why the chosen option is wrong |
| Feedback works overall (d=0.48) and depends on information content | Wisniewski et al. 2020 [67] | Same |
| A tailored push raised next-24h engagement only 3.9% (RR 1.039); larger on weekends, best at 12:30 (day difference not significant) | Micro-randomized trial, 1,255 adults in a workplace well-being app [68] | Reminders help a little. Let the student pick the time; do not assume ours |
| Optimising reminder wording raised DAU 0.5%, new-user retention 2% | Duolingo field experiments, KDD 2020 [69] | Vary copy; low priority |
| A visible intact streak increases engagement; a highlighted broken one reduces it, less so if it can be repaired | Silverman and Barasch 2023, seven studies, consumer behaviour, not learning outcomes [70] | Streak with repair; never shame a break |
| Separating streak from daily goal: day-14 retention +3.3% | Duolingo A/B (company blog) [71] | One short set keeps the streak |
| Android 13+: notifications are off by default; ask after the user knows the app, in context, with an explanation | Android guidance [72]; Expo: create the channel first or the prompt will not appear [73] | **Move the request off startup** |
| A custom pre-permission screen raises opt-in by X | **NV**: I found no primary experiment | Treat as guidance, measure it ourselves |

---

## Adopt / Try / Skip

### Adopt
1. **Ask for notifications in context**, not at startup: when a student saves a deadline or finishes a first set, after one sentence on what will arrive. [72][73]
2. **Explanation after every answer**, including why the picked option is wrong; mock exams show it in the results, with a mistake queue that comes back later. [60][65][66]
3. **Spaced review paced to the exam date**, short mixed sets as the daily loop. [63][64]
4. **Forgiving streak**: any short set counts, repair or freeze, no shame copy. [9][70][71]
5. **Never block practice** with hearts, energy, keys, ad credits or premium nags. If paid tiers arrive, keep practice, explanations and deadline reminders free. Students complain about exactly this. [1][6][7] (Product judgement from review samples.)
6. **Humane timers**: untimed by default for practice; timed mode matches the real exam's pace. [24]
7. **Motion onboarding with Reanimated + SVG**, no new dependency. [48][50][51]
8. **Offline-first and light**: no wasm or video in the first run. [11][57]
9. **Themed (monochrome) icon**, and verify edge-to-edge insets. [39][41][42]
10. **Local deadline reminders** at a time the student chooses. [68]

### Try (measure before keeping)
1. Skippable first-run check framed as "check your level", not "test". [3]
2. Home-screen deadline countdown widget (SDK 58, or the third-party library). [35][43]
3. Weekend mid-day reminder as one option in an A/B test. [68]
4. A few recall-style items beside MC. [62]
5. Light haptic and a spring on correct answers. [59]
6. SDK 57/58 upgrade on its own branch (needed before iOS 27; stable Expo UI, native tabs, widgets). Note SDK 56 shipped a memory regression fixed in 57. [33][34][35]

### Skip
| What | Why for this audience |
|---|---|
| Live Updates for deadlines or streaks | Google says not for upcoming events or alerts; very new API, early library [37][38] |
| Expo UI Expressive pieces on SDK 55 | alpha/beta, Android only, no web [28][29] |
| Skia, Rive for onboarding | Download and integration cost [57][58] |
| Lottie for now | New dependency and 479 KB wasm on web [56][57] |
| Shared element transitions | Experimental on 4.2 [54] |
| Predictive back animations | Depends on experimental navigation [33][40] |
| Custom Liquid Glass, App Intents, Live Activities | iOS not shipped; budget Android is the audience [35][47] |
| Leagues, reward chests, XP clutter | Review complaints [1][7] |

---

## Not verified
- Competitor question-screen layouts, most onboarding flows, and in-app paywall placement (no hands-on use, no screenshots).
- Quizlet's current free limits (help centre returned 403). Brilliant's "2 keys a day" rests on one user review. UWorld and Magoosh trial and score-predictor terms.
- Review samples are the few Play shows by default, not a representative or recent-sorted set.
- Native binary size of Lottie, Rive, Skia; any low-end frame-rate or memory benchmark.
- Whether SDK 55 can be built for iOS 27; Loading Indicator availability in SDK 56/57.
- Any experiment on permission priming; notification timing research on Filipino students or exam prep.
- Whether current local apps match the real UPCAT format.
- Meta-analysis [61] and [62] effect sizes: I read abstracts only; all papers in section 4 were read as abstracts, not full text.

## Sources (URL, date)
1. https://play.google.com/store/apps/details?id=com.duolingo (updated 2026-12-15; acc. 2026-12-23)
2. https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/ (2024-12-02)
3. https://blog.duolingo.com/lessons-from-asia-turning-local-research-into-global-experiments/ (2021-02-02)
4. https://blog.duolingo.com/how-duolingo-streak-builds-habit/ (2022-01-31)
5. https://blog.duolingo.com/duolingo-energy/ (2025-07-03)
6. https://play.google.com/store/apps/details?id=com.quizlet.quizletandroid (updated 2026-12-15)
7. https://play.google.com/store/apps/details?id=org.brilliant.android (updated 2026-12-18)
8. https://brilliant.org/help/using-brilliant/how-do-i-get-started-on-brilliant/ (acc.)
9. https://brilliant.org/help/features/what-is-a-streak-charge/ (acc.)
10. https://brilliant.org/help/using-brilliant/what-can-i-learn-on-brilliant-without-a-premium-subscription/ (acc.)
11. https://play.google.com/store/apps/details?id=org.khanacademy.android (updated 2026-10-26)
12. https://blog.khanacademy.org/?p=17224 (2024-08-07)
13. https://blog.khanacademy.org/keeping-your-streak-alive-insights-tips-from-the-last-6-months/ (2025-04-21)
14. https://play.google.com/store/apps/details?id=com.magoosh.gre.quiz.vocabulary (updated 2025-12-12)
15. https://magoosh.com/gre/ (acc.)
16. https://play.google.com/store/apps/details?id=com.uworld.collegeprep (updated 2026-12-08)
17. https://apps.apple.com/us/app/uworld-sat-act/id1219538225 (acc.)
18. https://play.google.com/store/apps/details?id=com.microblink.photomath (updated 2026-07-29)
19. https://play.google.com/store/apps/details?id=com.education.android.h.intelligence (updated 2026-12-09)
20. https://play.google.com/store/apps/details?id=com.embibe.student (updated 2026-12-21)
21. https://play.google.com/store/apps/details?id=com.byjus.thelearningapp (updated 2024-06-11)
22. https://inc42.com/buzz/byjus-app-goes-offline-on-play-store (2025-05-24)
23. https://play.google.com/store/apps/details?id=com.papi.mega_cet_reviewer (updated 2026-04-24)
24. https://play.google.com/store/apps/details?id=com.niotron.domingotambasacan.UPCAT_Reviewer (updated 2026-07-26)
25. https://play.google.com/store/apps/details?id=com.rrasoft.upcatereviewerph (updated 2026-04-15)
26. https://play.google.com/store/apps/details?id=com.prepiyo.app (updated 2026-05-24)
27. https://play.google.com/store/apps/details?id=ph.com.exam (updated 2026-12-18)
28. https://expo.dev/changelog/sdk-55 (2026-02-25)
29. https://docs.expo.dev/versions/v55.0.0/sdk/ui/jetpack-compose/ (acc.)
30. https://registry.npmjs.org/@expo/ui, tarball 55.0.17 contents and build.gradle (2026-05-19)
31. https://docs.expo.dev/versions/v55.0.0/sdk/ui/jetpack-compose/progress/ (acc.)
32. https://developer.android.com/jetpack/androidx/releases/compose-material3 (page 2026-12-16)
33. https://expo.dev/changelog/sdk-56 (2026-05-21, updated 2026-08-27)
34. https://expo.dev/changelog/sdk-57 (2026-06-30, updated 2026-08-27)
35. https://expo.dev/changelog/sdk-58 (2026-10-15)
36. https://docs.expo.dev/router/advanced/native-tabs/ (acc.)
37. https://developer.android.com/develop/ui/compose/notifications/live-update (page 2026-12-22)
38. https://github.com/software-mansion-labs/expo-live-updates (npm 0.0.0, 2025-09-02; acc.)
39. https://docs.expo.dev/versions/v55.0.0/config/app/ (acc.)
40. https://github.com/software-mansion/react-native-screens/discussions/2540 (date not checked; acc.)
41. https://developer.android.com/develop/ui/views/layout/edge-to-edge (page 2026-12-22)
42. https://developer.android.com/develop/ui/views/launch/icon_design_adaptive (page 2026-12-09)
43. https://registry.npmjs.org/react-native-android-widget (0.26.1, 2026-12-04) and https://saleksovski.github.io/react-native-android-widget/
44. https://docs.expo.dev/versions/latest/sdk/widgets/ (SDK 58; acc.)
45. https://docs.expo.dev/versions/v55.0.0/sdk/glass-effect/ (acc.)
46. https://docs.expo.dev/versions/v55.0.0/sdk/widgets/ (acc.)
47. https://developer.apple.com/documentation/bundleresources/information-property-list/uidesignrequirescompatibility (acc.)
48. https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/ (acc.)
49. https://docs.swmansion.com/react-native-reanimated/docs/guides/performance (acc.)
50. https://docs.swmansion.com/react-native-reanimated/docs/guides/animating-svg (acc.)
51. https://docs.swmansion.com/react-native-reanimated/docs/css-animations/animation-name and /css-transitions/transition-property (acc.)
52. https://docs.swmansion.com/react-native-reanimated/docs/guides/web-support (acc.)
53. https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/entering-exiting-animations (acc.)
54. https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview (acc.)
55. https://registry.npmjs.org/expo, `bundledNativeModules.json` of expo 55.0.32 (acc.)
56. https://github.com/lottie-react-native/lottie-react-native (README; acc.)
57. npm tarballs, measured 2026-12-23: https://registry.npmjs.org/@lottiefiles/dotlottie-web (0.85.0), /@rive-app/canvas-lite and /@rive-app/canvas (2.61.0), /canvaskit-wasm (0.42.0)
58. https://github.com/rive-app/rive-nitro-react-native (README; acc.)
59. https://docs.expo.dev/versions/v55.0.0/sdk/haptics/ (acc.)
60. https://pubmed.ncbi.nlm.nih.gov/16507066/ (2006-03)
61. https://doi.org/10.3102/0034654316689306 (2017-02)
62. https://pubmed.ncbi.nlm.nih.gov/25150680/ (2014-11)
63. https://pubmed.ncbi.nlm.nih.gov/26173288/ (2013-01)
64. https://pubmed.ncbi.nlm.nih.gov/19076480/ (2008-11)
65. https://pubmed.ncbi.nlm.nih.gov/18491500/ (2008-04)
66. https://doi.org/10.3102/0034654314564881 (2015-12)
67. https://pubmed.ncbi.nlm.nih.gov/32038429/ (2020-01)
68. https://pubmed.ncbi.nlm.nih.gov/30497999/ (2018-11-29)
69. https://doi.org/10.1145/3394486.3403351 (2020-08)
70. https://doi.org/10.1093/jcr/ucac029 (online 2022-06; journal 2023)
71. https://blog.duolingo.com/improving-the-streak/ (2020-11-19)
72. https://developer.android.com/develop/ui/compose/notifications/notification-permission (page 2026-12-22)
73. https://docs.expo.dev/versions/v55.0.0/sdk/notifications/ (acc.)

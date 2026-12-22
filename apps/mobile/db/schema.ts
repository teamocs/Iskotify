import { sqliteTable, text, integer, real, index, primaryKey } from 'drizzle-orm/sqlite-core'

export const subjects = sqliteTable('subjects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
})

export const topics = sqliteTable('topics', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  subjectId: text('subject_id').notNull(),
  status: text('status').notNull(),
}, (t) => [
  index('topics_subject_id_idx').on(t.subjectId),
])

export const flashcards = sqliteTable('flashcards', {
  id: text('id').primaryKey(),
  topicId: text('topic_id').notNull(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  explanation: text('explanation').notNull(),
  listingSlugs: text('listing_slugs').notNull().default('[]'),
  options: text('options').notNull().default('[]'),
  correctAnswerIndex: integer('correct_answer_index'),
  remoteUpdatedAt: integer('remote_updated_at'),
  aiOptions: text('ai_options'),
  aiCorrectIndex: integer('ai_correct_index'),
  aiExplanation: text('ai_explanation'),
  aiEnhancedAt: integer('ai_enhanced_at'),
  status: text('status').notNull().default('published'),
  // JSON-encoded (string|null)[], index-aligned with options/aiOptions (whichever
  // is actually served) — null at the correct index. Same text-storing-JSON
  // pattern as `options`/`listingSlugs` above.
  optionExplanations: text('option_explanations').notNull().default('[]'),
  strategyTip: text('strategy_tip').notNull().default(''),
  // Question-media (diagrams/infographics/comic panels/charts): public Supabase
  // Storage URL + caption + intrinsic pixel size (nullable — may be unknown).
  // Mirrors the nullable columns Supabase migration 054 adds.
  imageUrl: text('image_url'),
  imageAlt: text('image_alt'),
  imageWidth: integer('image_width'),
  imageHeight: integer('image_height'),
}, (t) => [
  index('flashcards_topic_id_idx').on(t.topicId),
])

export const listings = sqliteTable('listings', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  type: text('type').notNull(),
  status: text('status').notNull(),
  examDate: integer('exam_date'),
  region: text('region').notNull().default(''),
  description: text('description').notNull().default(''),
  requirements: text('requirements').notNull().default('[]'),
  coverage: text('coverage').notNull().default(''),
  provider: text('provider').notNull().default(''),
  externalUrl: text('external_url').notNull().default(''),
  deadline: integer('deadline'),
  grantAmount: text('grant_amount').notNull().default(''),
  province: text('province'),
  city: text('city'),
  scope: text('scope').notNull().default('national'),
  isVerified: integer('is_verified', { mode: 'boolean' }).notNull().default(false),
  incomeCeiling: integer('income_ceiling'),
  gwaRequirement: integer('gwa_requirement'),
  monthlyStipend: integer('monthly_stipend'),
  serviceObligationYears: integer('service_obligation_years'),
  hasEntranceExam: integer('has_entrance_exam', { mode: 'boolean' }).notNull().default(false),
  applicationWindow: text('application_window'),
  scholarshipMeta: text('scholarship_meta').notNull().default('{}'),
  resultsDate: integer('results_date'),
  // JSON array of course-cluster names this listing is open to, or ["all"]. Joins to
  // a student's target course via that course's career_courses.cluster.
  targetCourses: text('target_courses').notNull().default('[]'),
}, (t) => [
  index('listings_slug_idx').on(t.slug),
])

export const userSettings = sqliteTable('user_settings', {
  id: integer('id').primaryKey(),
  selectedListingSlug: text('selected_listing_slug').notNull().default(''),
  lastSyncedAt: integer('last_synced_at').notNull().default(0),
  fullName: text('full_name').notNull().default(''),
  school: text('school').notNull().default(''),
  gradeLevel: integer('grade_level'),
  googleId: text('google_id'),
  email: text('email'),
  notificationsEnabled: integer('notifications_enabled', { mode: 'boolean' }).default(true),
  // Legacy: the app has one (light) palette. Kept because SQLite columns are
  // append-only (db/client.ts migrations); nothing reads or writes it.
  theme: text('theme').notNull().default('system'),
  // focus_mode_enabled (db/client.ts) is left out on purpose: the screen-capture
  // focus mode it controlled is gone, and leaving it out keeps it off the
  // backup (sync.ts pushes the selected row). The SQLite column stays because
  // migrations are append-only; its DEFAULT 1 covers every insert.
  googleCalendarConnected: integer('google_calendar_connected', { mode: 'boolean' }).notNull().default(false),
  incomeBracket: text('income_bracket'),
  gwa: real('gwa'),
  province: text('province'),
  city: text('city'),
  hsGwaG8: real('hs_gwa_g8'),
  hsGwaG9: real('hs_gwa_g9'),
  hsGwaG10: real('hs_gwa_g10'),
  hsGwaG11: real('hs_gwa_g11'),
  schoolType: text('school_type'),
  isIndigenous: integer('is_indigenous', { mode: 'boolean' }).notNull().default(false),
  targetCampus: text('target_campus'),
  scoreDisclaimerAck: integer('score_disclaimer_ack', { mode: 'boolean' }).notNull().default(false),
  // Onboarding "Target University Exams" / "Target Courses" picks (JSON arrays as text).
  targetExams: text('target_exams').notNull().default('[]'),
  targetCourses: text('target_courses').notNull().default('[]'),
  // Canonical region of the user's entered school, used to order target exams.
  schoolRegion: text('school_region').notNull().default(''),
  // Monotonic schema version for the sync cursor. When SYNC_REV in sync.ts is
  // bumped, devices with a lower stored value do a full re-pull on next launch.
  syncRev: integer('sync_rev').notNull().default(0),
  // AI chat provider preference: 'local' = on-device Gemma 4 E2B, 'gemini' = user's BYOK Gemini key.
  aiProvider: text('ai_provider').notNull().default('local'),
  // Task I: Today's Plan notification preferences. dailyReminderHour is a
  // 0-23 local hour for the daily practice nudge (services/notifications.ts
  // reschedules DAILY at this hour instead of the hardcoded 9am default).
  // weeklySummaryEnabled gates the WEEKLY weak-areas nudge independently of
  // the notificationsEnabled master switch.
  dailyReminderHour: integer('daily_reminder_hour').notNull().default(9),
  weeklySummaryEnabled: integer('weekly_summary_enabled', { mode: 'boolean' }).notNull().default(true),
  // Furthest onboarding step reached (a StepId, or 'done'); '' = no marker yet.
  // Drives resume past skipped optional steps — see components/onboarding/flow.ts.
  onboardingStep: text('onboarding_step').notNull().default(''),
  // When the guided tour (app/tour.tsx) was first shown, epoch ms; 0 = never.
  // It opens automatically after onboarding only while this is 0. Device-local:
  // pullUserData doesn't restore it, and the launch gates never route to the tour.
  tourSeenAt: integer('tour_seen_at').notNull().default(0),
  // Supabase auth uid of the account whose data is on this device; '' = never
  // signed in (anonymous). Device-local bookkeeping read by services/sync.ts so
  // signing in as a DIFFERENT account never mixes the previous user's data in.
  ownerUserId: text('owner_user_id').notNull().default(''),
  // Durable "local curated edits not yet in the cloud backup" marker (epoch ms, 0 = clean).
  // Set by schedulePushUserData, cleared only by a push whose upsert succeeded. A pull that
  // finds it set pushes first, and skips every curated REPLACE if that push fails.
  pushDirtyAt: integer('push_dirty_at').notNull().default(0),
  // Last time a pull for this device's owner completed (epoch ms, 0 = never). pushUserData
  // refuses to overwrite a backup with an empty, never-pulled device.
  lastPullOkAt: integer('last_pull_ok_at').notNull().default(0),
  // ── Consent (P1b; RA 10173 / NPC Advisory 2024-03) ─────────────────────────────
  // Age band chosen on the consent step: 'adult' | 'minor'; '' = never asked.
  ageBand: text('age_band').notNull().default(''),
  // Version (ISO date) of the Terms/Privacy Policy the student accepted; '' = none.
  consentVersion: text('consent_version').notNull().default(''),
  // When the Terms/Privacy consent was given, epoch ms; 0 = never.
  consentedAt: integer('consented_at').notNull().default(0),
  // When a parent/guardian attestation was given (under-18 only), epoch ms; 0 = none.
  guardianConsentAt: integer('guardian_consent_at').notNull().default(0),
  // Separate opt-in for grades / household income / Indigenous status, epoch ms; 0 = no consent (or withdrawn).
  sensitiveConsentAt: integer('sensitive_consent_at').notNull().default(0),
  // Analytics opt-in: 1 = on, 0 = off, NULL = never chosen (derive from the age band).
  analyticsOptIn: integer('analytics_opt_in'),
  // When sensitive consent was last withdrawn (or declined), epoch ms; 0 = never. The
  // latest of this and sensitiveConsentAt decides across devices (utils/consent.ts).
  sensitiveWithdrawnAt: integer('sensitive_withdrawn_at').notNull().default(0),
  // When the analytics switch was last set, epoch ms; 0 = never chosen. Latest choice wins.
  analyticsChoiceAt: integer('analytics_choice_at').notNull().default(0),
  // ── Full Access (P3) cache ─────────────────────────────────────────────────────
  // Last known premium state (1 = Full Access) so an offline student keeps access.
  // Not the source of truth, never uploaded with the backup (services/sync.ts).
  premiumCached: integer('premium_cached', { mode: 'boolean' }).notNull().default(false),
  // When that state was last confirmed online, epoch ms; 0 = never.
  premiumCheckedAt: integer('premium_checked_at').notNull().default(0),
  // The Supabase user id premiumCached belongs to; '' = nobody. Trusted only for that account.
  premiumUserId: text('premium_user_id').notNull().default(''),
  // Epoch ms Full Access ends; null = no end date. Offline access stops once it passes.
  premiumExpiresAt: integer('premium_expires_at'),
  // When the student dismissed Today's "Complete your scholarship profile" prompt,
  // epoch ms; 0 = never. Device-local: pullUserData doesn't restore it; reset on an account switch.
  profilePromptDismissedAt: integer('profile_prompt_dismissed_at').notNull().default(0),
})

export const userProgress = sqliteTable('user_progress', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  flashcardId: text('flashcard_id').notNull(),
  correct: integer('correct', { mode: 'boolean' }).notNull(),
  answeredAt: integer('answered_at').notNull(),
}, (t) => [
  index('user_progress_flashcard_id_idx').on(t.flashcardId),
])

// Per-question attempt telemetry (Task D foundation for analytics/SRS): one
// row per question in every exam/upcat/diagnostic/flashcard run, written
// alongside (not instead of) the aggregate practice_sessions row.
export const questionAttempts = sqliteTable('question_attempts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionKey: integer('session_key').notNull(),
  sourceTable: text('source_table').notNull(),
  questionId: text('question_id').notNull(),
  listingSlug: text('listing_slug').notNull().default(''),
  subtest: text('subtest'),
  topic: text('topic'),
  selectedIndex: integer('selected_index'),
  correctIndex: integer('correct_index').notNull(),
  correct: integer('correct', { mode: 'boolean' }).notNull(),
  elapsedMs: integer('elapsed_ms').notNull().default(0),
  answeredAt: integer('answered_at').notNull(),
}, (t) => [
  index('question_attempts_answered_at_idx').on(t.answeredAt),
  index('question_attempts_question_id_idx').on(t.questionId),
  // Readiness and the estimator filter by source + subtest and order by recency.
  index('question_attempts_source_subtest_idx').on(t.sourceTable, t.subtest, t.answeredAt),
  // P4: last-seen lookups (unseen-first sampling) and Mistakes mode, per source + question.
  index('question_attempts_source_question_idx').on(t.sourceTable, t.questionId, t.answeredAt),
])

// Task H: SM-2-lite spaced-repetition state, one row per flashcard the user has
// reviewed at least once (no row = never reviewed / not yet scheduled). Column
// names deliberately mirror utils/srs.ts's SrsCardState so hooks/useRecordSrs.ts
// can read/write a row with no field renaming.
export const flashcardSrs = sqliteTable('flashcard_srs', {
  flashcardId: text('flashcard_id').primaryKey(),
  intervalDays: real('interval_days').notNull().default(0),
  easeFactor: real('ease_factor').notNull().default(2.5),
  repetitions: integer('repetitions').notNull().default(0),
  lapses: integer('lapses').notNull().default(0),
  dueAt: integer('due_at').notNull().default(0),
  lastReviewedAt: integer('last_reviewed_at'),
  lastGrade: text('last_grade'),
}, (t) => [
  index('flashcard_srs_due_at_idx').on(t.dueAt),
])

export const savedDecks = sqliteTable('saved_decks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  topicIds: text('topic_ids').notNull().default('[]'),
  createdAt: integer('created_at').notNull(),
})

export const focusListings = sqliteTable('focus_listings', {
  listingSlug: text('listing_slug').primaryKey(),
  priority:    integer('priority').notNull(),
  addedAt:     integer('added_at').notNull(),
})

export const practiceSessions = sqliteTable('practice_sessions', {
  id:           integer('id').primaryKey({ autoIncrement: true }),
  listingSlug:  text('listing_slug').notNull().default(''),
  topicId:      text('topic_id').notNull().default(''),
  deckId:       text('deck_id').notNull().default(''),
  score:        integer('score').notNull().default(0),
  total:        integer('total').notNull().default(0),
  durationSecs: integer('duration_secs').notNull().default(0),
  completedAt:  integer('completed_at').notNull(),
  subtest:      text('subtest'),
  // Sitting classification + grouping key (null on legacy rows) — see utils/sessionKind.
  kind:         text('kind'),
  attemptKey:   integer('attempt_key'),
})

export const coachPhrases = sqliteTable('coach_phrases', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category').notNull(),
  text: text('text').notNull(),
  generatedAt: integer('generated_at').notNull(),
  contextHash: text('context_hash').notNull(),
  consumed: integer('consumed', { mode: 'boolean' }).notNull().default(false),
}, t => [
  index('coach_phrases_consumed_idx').on(t.consumed, t.generatedAt),
])

export const userRequirements = sqliteTable('user_requirements', {
  listingSlug: text('listing_slug').notNull(),
  requirementIndex: integer('requirement_index').notNull(),
  acquiredAt: integer('acquired_at').notNull(),
}, t => [
  primaryKey({ columns: [t.listingSlug, t.requirementIndex] }),
])

export const notes = sqliteTable('notes', {
  id: text('id').primaryKey(),
  title: text('title').notNull().default(''),
  content: text('content').notNull().default(''),
  type: text('type').notNull().default('text'),
  color: text('color'),
  isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  isTrashed: integer('is_trashed', { mode: 'boolean' }).notNull().default(false),
  trashedAt: integer('trashed_at'),
  reminderAt: integer('reminder_at'),
  googleEventId: text('google_event_id'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (t) => [
  index('notes_updated_at_idx').on(t.updatedAt),
  index('notes_archived_idx').on(t.isArchived),
  index('notes_trashed_idx').on(t.isTrashed),
])

export const noteLabels = sqliteTable('note_labels', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  createdAt: integer('created_at').notNull(),
})

export const noteLabelAssignments = sqliteTable('note_label_assignments', {
  noteId: text('note_id').notNull(),
  labelId: text('label_id').notNull(),
}, (t) => [
  primaryKey({ columns: [t.noteId, t.labelId] }),
  index('note_label_assignments_note_idx').on(t.noteId),
])

export const upcatPassages = sqliteTable('upcat_passages', {
  setId: text('set_id').primaryKey(),
  subtest: text('subtest').notNull(),
  passageText: text('passage_text').notNull(),
})

export const upcatQuestions = sqliteTable('upcat_questions', {
  questionId: text('question_id').primaryKey(),
  subtest: text('subtest').notNull(),
  mainSubject: text('main_subject'),
  topic: text('topic'),
  subtopic: text('subtopic'),
  questionFormat: text('question_format'),
  cognitiveLevel: text('cognitive_level'),
  difficulty: text('difficulty'),
  curriculumAlignment: text('curriculum_alignment'),
  questionText: text('question_text').notNull(),
  options: text('options').notNull().default('[]'),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation').notNull(),
  setId: text('set_id'),
  setPosition: integer('set_position'),
  hasVisual: integer('has_visual', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('published'),
  skillCategory: text('skill_category'),
  remoteUpdatedAt: integer('remote_updated_at'),
  // JSON-encoded (string|null)[], index-aligned with `options` — null at the
  // correct index. Same text-storing-JSON pattern as `options` above.
  optionExplanations: text('option_explanations').notNull().default('[]'),
  strategyTip: text('strategy_tip').notNull().default(''),
  // Question-media: public Supabase Storage URL + caption + intrinsic pixel
  // size (nullable — may be unknown). Mirrors Supabase migration 054.
  // hasVisual=true AND imageUrl=null means "figure required but missing" —
  // such questions must be excluded from every exam/quiz builder.
  imageUrl: text('image_url'),
  imageAlt: text('image_alt'),
  imageWidth: integer('image_width'),
  imageHeight: integer('image_height'),
}, (t) => [
  index('upcat_questions_subtest_idx').on(t.subtest),
  index('upcat_questions_set_idx').on(t.setId),
])

export const upcatFacts = sqliteTable('upcat_facts', {
  id: text('id').primaryKey(),
  topic: text('topic').notNull(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  source: text('source'),
  validYear: integer('valid_year'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const questionFeedback = sqliteTable('question_feedback', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  cardId: text('card_id').notNull(),
  reason: text('reason').notNull().default(''),
  createdAt: integer('created_at').notNull(),
  // Offline-first report queue: which Supabase table the question came from,
  // a snapshot of the question text, and whether the row reached question_reports.
  // NOT NULL + DEFAULT must match the migrations (silent-NULL-insert rule).
  sourceTable: text('source_table').notNull().default('flashcards'),
  questionText: text('question_text').notNull().default(''),
  synced: integer('synced').notNull().default(0),
})

export const upcatCutoffs = sqliteTable('upcat_cutoffs', {
  id: text('id').primaryKey(),
  campus: text('campus').notNull(),
  program: text('program'),
  cutoff: real('cutoff').notNull(),
  year: integer('year'),
  isEstimate: integer('is_estimate', { mode: 'boolean' }).notNull().default(true),
})

// ── Epic D: Career tables ─────────────────────────────────────────────────────

export const careerCourses = sqliteTable('career_courses', {
  courseId: text('course_id').primaryKey(),
  name: text('name'),
  cluster: text('cluster'),
  careerTag: text('career_tag'),
  demand: text('demand'),
  boardExam: integer('board_exam', { mode: 'boolean' }).notNull().default(false),
  boardExamName: text('board_exam_name'),
  durationYears: real('duration_years'),
  topCountries: text('top_countries').notNull().default('[]'),
  summary: text('summary'),
  studentTip: text('student_tip'),
  aiNote: text('ai_note'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const careerDestinations = sqliteTable('career_destinations', {
  id: text('id').primaryKey(),
  courseId: text('course_id'),
  country: text('country'),
  demandRating: text('demand_rating'),
  salaryMin: real('salary_min'),
  salaryMax: real('salary_max'),
  salaryLocal: text('salary_local'),
  salaryType: text('salary_type'),
  visaPathway: text('visa_pathway'),
  prPathway: text('pr_pathway'),
  credential: text('credential'),
  licensingExam: text('licensing_exam'),
  languageRequired: text('language_required'),
  timelineMonths: integer('timeline_months'),
  programName: text('program_name'),
  specializations: text('specializations').notNull().default('[]'),
  notes: text('notes'),
  saturationWarning: text('saturation_warning'),
  source: text('source'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const careerCountries = sqliteTable('career_countries', {
  code: text('code').primaryKey(),
  name: text('name'),
  region: text('region'),
  immigrationSystem: text('immigration_system'),
  whyDemand: text('why_demand'),
  languageRequired: text('language_required'),
  prPathway: text('pr_pathway'),
  notes: text('notes'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const careerPrograms = sqliteTable('career_programs', {
  id: text('id').primaryKey(),
  name: text('name'),
  countryRegion: text('country_region'),
  coursesCovered: text('courses_covered').notNull().default('[]'),
  managingBody: text('managing_body'),
  slots: text('slots'),
  requirements: text('requirements'),
  immigrationOutcome: text('immigration_outcome'),
  website: text('website'),
  notes: text('notes'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const aiCareerImpact = sqliteTable('ai_career_impact', {
  courseId: text('course_id').primaryKey(),
  courseName: text('course_name'),
  cluster: text('cluster'),
  boardExam: integer('board_exam', { mode: 'boolean' }).notNull().default(false),
  boardExamName: text('board_exam_name'),
  automationRiskLow: integer('automation_risk_low'),
  automationRiskHigh: integer('automation_risk_high'),
  aiSafetyScore: integer('ai_safety_score'),
  aiSafetyLabel: text('ai_safety_label'),
  colorCode: text('color_code'),
  whatAiTakesOver: text('what_ai_takes_over').notNull().default('[]'),
  whatStaysHuman: text('what_stays_human').notNull().default('[]'),
  newJobsEmerging: text('new_jobs_emerging').notNull().default('[]'),
  skillsToDevelop: text('skills_to_develop').notNull().default('[]'),
  careerOutlook2030: text('career_outlook_2030'),
  keyStat: text('key_stat'),
  keySource: text('key_source'),
  keyQuote: text('key_quote'),
  quoteBy: text('quote_by'),
  phAdvantage: text('ph_advantage'),
  phNotes: text('ph_notes'),
  kuyaBawSummary: text('kuya_baw_summary'),
  lastUpdated: text('last_updated'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const careerFacts = sqliteTable('career_facts', {
  id: text('id').primaryKey(),
  courseId: text('course_id'),
  queryType: text('query_type'),
  courseName: text('course_name'),
  quickAnswer: text('quick_answer'),
  keyCaveat: text('key_caveat'),
  pointTo: text('point_to'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

// ── Epic C: University / course tables ───────────────────────────────────────

export const tertiarySchools = sqliteTable('tertiary_schools', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  acronym: text('acronym'),
  region: text('region'),
  province: text('province'),
  city: text('city'),
  type: text('type'),
  isSuc: integer('is_suc', { mode: 'boolean' }).notNull().default(false),
  isLuc: integer('is_luc', { mode: 'boolean' }).notNull().default(false),
  depedSchoolId: integer('deped_school_id'),
  rankInProvince: integer('rank_in_province'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const universityProfiles = sqliteTable('university_profiles', {
  schoolId: text('school_id').primaryKey(),
  dataTier: text('data_tier'),
  institutionType: text('institution_type'),
  yearEstablished: text('year_established'),
  knownForCourses: text('known_for_courses').notNull().default('[]'),
  prcTopCourses: text('prc_top_courses').notNull().default('[]'),
  chedCoeCod: text('ched_coe_cod'),
  accreditation: text('accreditation'),
  entranceExamName: text('entrance_exam_name'),
  entranceExamAcronym: text('entrance_exam_acronym'),
  testingCenterType: text('testing_center_type'),
  applicationOpen: text('application_open'),
  applicationClose: text('application_close'),
  examMonth: text('exam_month'),
  estimatedPassingRate: text('estimated_passing_rate'),
  estimatedSlots: text('estimated_slots'),
  tuitionFeeRange: text('tuition_fee_range'),
  freeTuition: integer('free_tuition', { mode: 'boolean' }),
  academicCalendar: text('academic_calendar'),
  coursesOffered: text('courses_offered').notNull().default('[]'),
  scholarshipsOffered: text('scholarships_offered').notNull().default('[]'),
  websiteUrl: text('website_url'),
  applicationPortalUrl: text('application_portal_url'),
  facebookUrl: text('facebook_url'),
  examDifficulty: integer('exam_difficulty'),
  notablePrograms: text('notable_programs').notNull().default('[]'),
  prcStrongBoards: text('prc_strong_boards').notNull().default('[]'),
  notes: text('notes'),
  dataConfidence: text('data_confidence'),
  // Task 5: paper-document requirements vs eligibility qualifications (both
  // JSON-encoded text[] mirrors, same convention as coursesOffered/scholarshipsOffered).
  requirements: text('requirements').notNull().default('[]'),
  qualifications: text('qualifications').notNull().default('[]'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const courseSchoolRankings = sqliteTable('course_school_rankings', {
  id: text('id').primaryKey(),
  courseTab: text('course_tab').notNull(),
  courseName: text('course_name'),
  rank: integer('rank'),
  schoolName: text('school_name').notNull(),
  region: text('region'),
  province: text('province'),
  wilsonScore: real('wilson_score'),
  rawPassRate: real('raw_pass_rate'),
  totalExaminees: integer('total_examinees'),
  totalPassers: integer('total_passers'),
  yearsWithData: text('years_with_data'),
  examPeriods: integer('exam_periods'),
  tertiarySchoolId: text('tertiary_school_id'),
  remoteUpdatedAt: integer('remote_updated_at'),
}, (t) => [
  index('course_school_rankings_tab_idx').on(t.courseTab),
])

export const courseSchoolQuality = sqliteTable('course_school_quality', {
  id: text('id').primaryKey(),
  schoolName: text('school_name').notNull(),
  region: text('region'),
  province: text('province'),
  city: text('city'),
  courseStandardized: text('course_standardized'),
  courseGroup: text('course_group'),
  schoolType: text('school_type'),
  chedCoeCod: text('ched_coe_cod'),
  qualityScore: integer('quality_score'),
  qualityTier: text('quality_tier'),
  accreditations: text('accreditations').notNull().default('[]'),
  hasPrcBoard: integer('has_prc_board', { mode: 'boolean' }),
  qsSubjectRank: text('qs_subject_rank'),
  dataConfidence: text('data_confidence'),
  tertiarySchoolId: text('tertiary_school_id'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const barResults = sqliteTable('bar_results', {
  id: text('id').primaryKey(),
  schoolName: text('school_name').notNull(),
  region: text('region'),
  province: text('province'),
  year: integer('year'),
  passRate: real('pass_rate'),
  nationalAvg: real('national_avg'),
  scRank: integer('sc_rank'),
  notes: text('notes'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const courseTaxonomyMap = sqliteTable('course_taxonomy_map', {
  courseTab: text('course_tab').primaryKey(),
  careerCourseId: text('career_course_id'),
  label: text('label'),
  kind: text('kind'),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const admissionsUpdates = sqliteTable('admissions_updates', {
  id: text('id').primaryKey(), reportDate: text('report_date'), severity: text('severity').notNull(),
  schoolSlug: text('school_slug'), schoolName: text('school_name'), title: text('title').notNull(),
  body: text('body').notNull(), actionRequired: text('action_required'),
  eventDate: text('event_date'), eventType: text('event_type'),
  sources: text('sources').notNull().default('[]'),
  verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const resultWatches = sqliteTable('result_watches', {
  slug: text('slug').primaryKey(), addedAt: integer('added_at').notNull(),
})

// ── Exam Blueprints (data-driven exam mechanics) ─────────────────────────────

export const examSkillCategories = sqliteTable('exam_skill_categories', {
  name: text('name').primaryKey(),
  requiresSpatialLogic: integer('requires_spatial_logic', { mode: 'boolean' }).notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const examBlueprints = sqliteTable('exam_blueprints', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull().default(''),
  acronym: text('acronym').notNull().default(''),
  totalItems: integer('total_items').notNull().default(0),
  totalTimeMinutes: integer('total_time_minutes').notNull().default(0),
  hasGuessingPenalty: integer('has_guessing_penalty', { mode: 'boolean' }).notNull().default(false),
  guessingPenalty: real('guessing_penalty').notNull().default(0.25),
  sectionBlocked: integer('section_blocked', { mode: 'boolean' }).notNull().default(false),
  scoringNote: text('scoring_note').notNull().default(''),
  mechanicsNote: text('mechanics_note').notNull().default(''),
  status: text('status').notNull().default('draft'),
  displayOrder: integer('display_order').notNull().default(0),
  remoteUpdatedAt: integer('remote_updated_at'),
})

export const examBlueprintSections = sqliteTable('exam_blueprint_sections', {
  id: text('id').primaryKey(),
  blueprintSlug: text('blueprint_slug').notNull(),
  name: text('name').notNull().default(''),
  skillCategory: text('skill_category').notNull().default(''),
  itemCount: integer('item_count').notNull().default(0),
  timeMinutes: integer('time_minutes'),
  requiresSpatialLogic: integer('requires_spatial_logic', { mode: 'boolean' }).notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  remoteUpdatedAt: integer('remote_updated_at'),
}, (t) => [index('exam_blueprint_sections_slug_idx').on(t.blueprintSlug)])

// ── Task I: Personalized study plan ──────────────────────────────────────────
// One row per generated plan item (2-4 per calendar day), created idempotently
// by hooks/useStudyPlan.ts on the first load of a given planDate. completedAt
// is set either by a manual check-off or automatically when a matching
// practice session / SRS review completes — see utils/studyPlan.ts's
// itemMatchesSession / itemMatchesSrsReview and services/studyPlan.ts's
// mark-done bookkeeping.
export const studyPlanItems = sqliteTable('study_plan_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // 'YYYY-MM-DD', device-local calendar day — utils/studyPlan.ts's formatPlanDate.
  planDate: text('plan_date').notNull(),
  kind: text('kind').notNull(),
  // topicId (topic_practice) / listingSlug (mock_section) / '' (srs_review, diagnostic).
  refId: text('ref_id').notNull().default(''),
  targetCount: integer('target_count').notNull().default(1),
  completedAt: integer('completed_at'),
  createdAt: integer('created_at').notNull(),
}, (t) => [
  index('study_plan_items_plan_date_idx').on(t.planDate),
])

export const examCourseNotes = sqliteTable('exam_course_notes', {
  id: text('id').primaryKey(),
  blueprintSlug: text('blueprint_slug').notNull(),
  courseCluster: text('course_cluster').notNull().default('all'),
  note: text('note').notNull().default(''),
  minPercentile: integer('min_percentile'),
  displayOrder: integer('display_order').notNull().default(0),
  remoteUpdatedAt: integer('remote_updated_at'),
}, (t) => [index('exam_course_notes_slug_idx').on(t.blueprintSlug)])

// ── Exam safety Fix 1: in-progress mock/subtest/diagnostic run persistence ───
// One row per in-progress timed run, keyed by a stable runKey (e.g.
// 'exam:upcat', 'upcat:all:full', 'diagnostic:Science') — see
// utils/examRunPersistence.ts's runKeyFor(). Written on every answer while
// the run is in progress, deleted on submit. questionIds/sectionNames/answers
// are JSON-encoded text (same pattern as flashcards.options etc.) so a run
// can be reconstructed by re-fetching the current question pool and
// reordering by id — see reorderByIds()/reconstructBuiltExamFromRun().
export const examRuns = sqliteTable('exam_runs', {
  runKey: text('run_key').primaryKey(),
  kind: text('kind').notNull(), // 'exam' | 'upcat' | 'diagnostic'
  slug: text('slug').notNull().default(''),
  mode: text('mode').notNull().default(''),
  questionIds: text('question_ids').notNull().default('[]'),
  sectionNames: text('section_names').notNull().default('[]'),
  answers: text('answers').notNull().default('{}'),
  marked: text('marked').notNull().default('[]'), // indexes marked for review
  checked: text('checked'), // answers as you go: indexes already checked; null = answers at the end
  idx: integer('idx').notNull().default(0),
  sectionIdx: integer('section_idx').notNull().default(0),
  floorIdx: integer('floor_idx').notNull().default(0),
  endTime: integer('end_time'),
  sectionEndTime: integer('section_end_time'),
  startedAt: integer('started_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

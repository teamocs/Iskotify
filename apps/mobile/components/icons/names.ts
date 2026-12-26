import {
  Bell1Outlined, Book1Outlined, Books2Outlined, Bulb2Outlined, CalendarDaysOutlined, Calculator1Outlined,
  CertificateBadge1Outlined, CheckCircle1Outlined, ClipboardOutlined, CloudRefreshClockwiseOutlined, Crown3Outlined,
  Dumbbell1Outlined, FileQuestionOutlined, Flag1Outlined, Globe1Outlined, GlobeStandOutlined, GraduationCap1Outlined,
  Home2Outlined, Layers1Outlined, Megaphone1Outlined, Notebook1Outlined, Pencil1Outlined, RefreshCircle1ClockwiseOutlined,
  Search1Outlined, SparkOutlined, StopwatchOutlined, TargetUserOutlined, TrendUp1Outlined, Trophy1Outlined,
} from '@lineiconshq/free-icons'

/** Iskotify's own icons, by what they mean. Small utility glyphs (chevrons, close, plus, check) stay Lineicons. */
export const FALLBACK = {
  today: Home2Outlined, practice: Pencil1Outlined, explore: GlobeStandOutlined, progress: TrendUp1Outlined, search: Search1Outlined,
  bell: Bell1Outlined, sprint: StopwatchOutlined, drill: Dumbbell1Outlined, mistakes: RefreshCircle1ClockwiseOutlined,
  diagnostic: Flag1Outlined, mock: FileQuestionOutlined, book: Book1Outlined, subjects: Books2Outlined, flashcards: Layers1Outlined,
  calendar: CalendarDaysOutlined, school: GraduationCap1Outlined, scholarship: CertificateBadge1Outlined, globe: Globe1Outlined,
  news: Megaphone1Outlined, calculator: Calculator1Outlined, notebook: Notebook1Outlined, requirements: ClipboardOutlined,
  crown: Crown3Outlined, trophy: Trophy1Outlined, success: CheckCircle1Outlined, sync: CloudRefreshClockwiseOutlined,
  streak: SparkOutlined, target: TargetUserOutlined,
  math: Calculator1Outlined, science: Bulb2Outlined, language: Pencil1Outlined, reading: Book1Outlined,
  mental: SparkOutlined, general: Globe1Outlined,
} as const

export type AppIconName = keyof typeof FALLBACK

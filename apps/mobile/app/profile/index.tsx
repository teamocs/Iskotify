import { useState, useEffect, useCallback, useRef } from 'react'
import { View, Alert, RefreshControl, Platform } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { eq } from 'drizzle-orm'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import {
  ArrowLeftOutlined,
  Gear1Outlined,
  Upload1Outlined,
  Download1Outlined,
  ChevronUpOutlined,
  ChevronDownOutlined,
  XmarkOutlined,
  GoogleOutlined,
  ExitOutlined,
  Trash3Outlined,
  TrendUp1Outlined,
  GraduationCap1Outlined,
  Crown3Outlined,
  PlusOutlined,
  Bell1Outlined,
  Comment1Outlined,
  Bug1Outlined,
  Shield2Outlined,
  ClipboardOutlined,
} from '@lineiconshq/free-icons'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useTheme } from '../../theme/ThemeContext'
import { useDb } from '../../hooks/useDb'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useFocusListings, type FocusListing } from '../../hooks/useFocusListings'
import { useNotifications } from '../../hooks/useNotifications'
import { useHomeStats } from '../../hooks/useHomeStats'
import { exportUserData, importUserData } from '../../services/export'
import { resetStudyData } from '../../services/resetStudyData'
import { scholarshipProfileIncomplete, studentProfileFromSettings, type IncomeBracket } from '../../utils/scholarshipMatch'
import { supabase } from '../../services/supabase'
import { clearWebData } from '../../services/webReset'
import { resetAnalytics } from '../../lib/analytics'
import { clearRecentSearches } from '../../components/search/recentSearches'
import { userSettings, listings } from '../../db/schema'
import { TargetCoursesCard } from '../../components/TargetCoursesCard'
import { DeleteAccountSheet } from '../../components/DeleteAccountSheet'
import { Screen } from '../../components/ui/Screen'
import { TwoColumn } from '../../components/ui/TwoColumn'
import { Card } from '../../components/ui/Card'
import { InsetGroup, InsetRow } from '../../components/ui/InsetGroup'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ui/ErrorState'
import { Text } from '../../components/ui/Text'
import { PressableScale } from '../../components/ui/Pressable'
import { WebRefreshButton } from '../../components/ui/WebRefreshButton'
import { decorative, focusRing, heading } from '../../components/ui/a11y'
import { layout, motion, radius, spacing } from '../../theme/tokens'
import { useSyncStatus } from '../../hooks/useSyncStatus'
import { syncOnLaunch, pushBeforeSignOut, clearLocalAccountData } from '../../services/sync'
import { usePremium } from '../../hooks/usePremium'
import { formatAccessDate } from '../../utils/premiumLimits'
import { remindersSupported } from '../../utils/remindersSupported'
import { signOutPremium } from '../../services/premiumState'

interface ProfileData {
  fullName: string
  school: string
  gradeLevel: number | null
  city: string
  googleId: string
  email: string
  listingTitle: string
  scholarshipIncomplete: boolean
}

const DEFAULT: ProfileData = {
  fullName: 'Student',
  school: '—',
  gradeLevel: null,
  city: '',
  googleId: '',
  email: '',
  listingTitle: 'No exam selected',
  scholarshipIncomplete: true,
}

type LoadStatus = 'loading' | 'ready' | 'error'

/** 9 → "9:00 AM" (the Settings reminder-time format). */
function formatHour(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}:00 ${hour < 12 ? 'AM' : 'PM'}`
}

/** A 44×44 icon button (header actions, reorder controls). */
function IconButton({
  icon, label, onPress, disabled, hint, tone = 'secondary',
}: {
  icon: typeof Gear1Outlined
  label: string
  onPress: () => void
  disabled?: boolean
  hint?: string
  tone?: 'primary' | 'secondary'
}) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-disabled={!!disabled}
      style={({ pressed, hovered, focused }) => [
        {
          width: layout.headerButton.hit, height: layout.headerButton.hit, borderRadius: radius.capsule,
          alignItems: 'center', justifyContent: 'center',
          backgroundColor: (pressed || hovered) && !disabled ? t.surface2 : 'transparent',
          opacity: disabled ? 0.35 : 1,
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <Lineicons icon={icon} size={20} color={tone === 'primary' ? t.textPrimary : t.textSecondary} />
    </PressableScale>
  )
}

// ── Drag-to-reorder focus item ───────────────────────────────────────────────

function DragHandle({ color }: { color: string }) {
  // 6-dot grip, drawn (not a glyph).
  const dot = { width: 4, height: 4, borderRadius: 2, backgroundColor: color }
  return (
    <View {...decorative} style={{ width: 20, alignItems: 'center', gap: 3, paddingVertical: 2 }}>
      {[0, 1, 2].map(r => (
        <View key={r} style={{ flexDirection: 'row', gap: 3 }}>
          <View style={dot} />
          <View style={dot} />
        </View>
      ))}
    </View>
  )
}

function FocusListItem({
  item, index, total, onMoveUp, onMoveDown, onRemove, isDragging, onDragStart,
}: {
  item: FocusListing
  index: number
  total: number
  onMoveUp: () => void
  onMoveDown: () => void
  onRemove: () => void
  isDragging: boolean
  onDragStart: () => void
}) {
  const { theme: t } = useTheme()
  const reduced = useReducedMotion()
  const scale = useSharedValue(1)
  const lifted = useSharedValue(0)
  const liftedBg = t.surface2

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    backgroundColor: lifted.value > 0.5 ? liftedBg : 'transparent',
    zIndex: isDragging ? 10 : 1,
  }))

  // Long press lifts the row (visual cue). Under reduced motion the lift is
  // an instant background change, with no scale spring.
  const spring = motion.spring.snappy
  const longPressGesture = Gesture.LongPress()
    .minDuration(300)
    .onStart(() => {
      scale.value = reduced ? 1 : withSpring(1.02, spring)
      lifted.value = 1
      runOnJS(onDragStart)()
    })
    .onFinalize(() => {
      scale.value = reduced ? 1 : withSpring(1, spring)
      lifted.value = 0
    })

  const isFirst = index === 0
  const isLast = index === total - 1

  return (
    <GestureDetector gesture={longPressGesture}>
      <Animated.View
        style={[
          animStyle,
          {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: layout.rowMinHeight + 12,
            paddingHorizontal: spacing.sm, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: t.divider,
          },
        ]}
      >
        <PressableScale
          onPress={() => Alert.alert('Reorder', 'Long-press an exam to drag it, or use the up and down buttons.')}
          accessibilityRole="button"
          accessibilityLabel={`Reorder ${item.title}`}
          accessibilityHint="Long-press to drag, or use the up and down buttons"
          style={{ width: 32, height: layout.rowMinHeight, alignItems: 'center', justifyContent: 'center' }}
        >
          <DragHandle color={t.textTertiary} />
        </PressableScale>

        {/* Badge pins itself to flex-start; the wrapper centres it in the row. */}
        <View style={{ alignSelf: 'center' }}>
          <Badge label={`#${item.priority}`} tone="accent" />
        </View>

        <Text role="body" numberOfLines={2} style={{ flex: 1, marginLeft: spacing.xs }}>
          {item.title}
        </Text>

        <IconButton icon={ChevronUpOutlined} label={`Move ${item.title} up`} onPress={onMoveUp} disabled={isFirst} />
        <IconButton icon={ChevronDownOutlined} label={`Move ${item.title} down`} onPress={onMoveDown} disabled={isLast} />
        <IconButton icon={XmarkOutlined} label={`Remove ${item.title} from your focus list`} onPress={onRemove} />
      </Animated.View>
    </GestureDetector>
  )
}

// ── Main screen ──────────────────────────────────────────────────────────────

/**
 * Profile (opened from the avatar; not a tab). Identity, focus list and
 * target courses on the left; links to Progress and the scholarship profile,
 * then data and account actions on the right (desktop), stacked on phones.
 * Analytics lives in Progress only — this screen links there.
 */
// Profile is a sheet over the tabs on native (a push on web). Going to a tab
// closes it first, so a second set of tabs is never stacked under the sheet.
function closeTo(href: '/(tabs)/explore' | '/(tabs)/progress') {
  if (router.canDismiss?.()) router.dismiss()
  router.navigate(href)
}

// After sign-out / reset / delete: clear the whole stack (the sheet and the
// tabs under it), then land on the signed-out screen.
function leaveSignedOut(href: Parameters<typeof router.replace>[0]) {
  if (router.canDismiss?.()) router.dismissAll()
  router.replace(href)
}

export default function ProfileScreen() {
  const db = useDb()
  // P3: the Full Access row exists only with the paywall flag on.
  const premium = usePremium()
  const bp = useBreakpoint()
  const [profile, setProfile] = useState<ProfileData>(DEFAULT)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const { focusListings: focusListingsData, moveListing, removeListing } = useFocusListings()
  const { theme: t } = useTheme()
  const [draggingSlug, setDraggingSlug] = useState<string | null>(null)
  // Signed in = a live Supabase session OR a stored Google identity. Web
  // email/password students have a session but no Google id.
  const [hasSession, setHasSession] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const sync = useSyncStatus()
  // Study reminders: the same master switch as Settings > Notifications.
  const { focusedListings: reminderListings } = useHomeStats()
  const { enabled: remindersOn, toggle: toggleReminders, dailyReminderHour } = useNotifications()
  const isMountedRef = useRef(true)
  const loadingRef = useRef(false)

  const loadProfile = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    try {
      const rows = await db.select().from(userSettings).where(eq(userSettings.id, 1)).limit(1)
      const row = rows[0]
      if (!row) {
        if (isMountedRef.current) setStatus('ready')
        return
      }

      let listingTitle = 'No exam selected'
      if (row.selectedListingSlug) {
        const lr = await db
          .select({ title: listings.title })
          .from(listings)
          .where(eq(listings.slug, row.selectedListingSlug))
          .limit(1)
        listingTitle = lr[0]?.title ?? 'No exam selected'
      }

      if (isMountedRef.current) {
        setProfile({
          fullName: row.fullName || 'Student',
          school: row.school || '—',
          gradeLevel: row.gradeLevel ?? null,
          city: row.city ?? '',
          googleId: row.googleId ?? '',
          email: row.email ?? '',
          listingTitle,
          // Without consent to use income and GWA they count as not added, so the card prompts for them.
          scholarshipIncomplete: scholarshipProfileIncomplete({
            gwa: studentProfileFromSettings(row).gwa ?? null,
            province: row.province ?? null,
            incomeBracket: (studentProfileFromSettings(row).incomeBracket as IncomeBracket | undefined) ?? null,
          }),
        })
        setStatus('ready')
      }
    } catch (e) {
      console.warn('[profile] load error:', e)
      if (isMountedRef.current) setStatus('error')
    } finally {
      loadingRef.current = false
    }
  }, [db])

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  const checkSession = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession()
      if (isMountedRef.current) setHasSession(!!data.session)
    } catch {
      // Unknown: fall back to the stored identity alone.
    }
  }, [])

  useFocusEffect(useCallback(() => {
    void loadProfile()
    void checkSession()
  }, [loadProfile, checkSession]))

  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try { await loadProfile() } finally { setRefreshing(false) }
  }, [loadProfile])

  // Web-only refresh: run a full sync then reload profile data.
  const webRefresh = useCallback(async () => {
    if (refreshing || sync.isSyncing) return
    setRefreshing(true)
    try {
      await syncOnLaunch(db)
      await loadProfile()
    } catch (e) {
      console.warn('[profile] webRefresh error:', e)
    } finally {
      setRefreshing(false)
    }
  }, [db, loadProfile, refreshing, sync.isSyncing])

  const retry = useCallback(() => {
    setStatus('loading')
    void loadProfile()
  }, [loadProfile])

  async function handleExport() {
    try {
      const result = await exportUserData(db)
      if (result.status === 'saved') {
        Alert.alert('Export complete', `Saved as ${result.filename}`)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export data. Please try again.'
      Alert.alert('Export failed', msg)
    }
  }

  async function handleImport() {
    try {
      await importUserData(db)
      Alert.alert('Import successful', 'Your data has been restored.', [
        { text: 'OK', onPress: () => void loadProfile() },
      ])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not import data.'
      Alert.alert('Import failed', msg)
    }
  }

  // On web, sign-out routes to /auth/sign-in (the web login screen).
  // On native, it routes to /landing (the native welcome/Google sign-in screen).
  const postSignOutRoute = Platform.OS === 'web' ? '/auth/sign-in' : '/landing'
  // Sign-IN entry (for users who skipped auth at startup) reuses the existing auth flow.
  const signInRoute = postSignOutRoute

  // react-native-web's Alert.alert is a NO-OP, so destructive actions use
  // window.confirm() on web and the two-button Alert on native. The action
  // runs only after a TRUE confirm on both platforms.
  function confirmDestructive(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : false
      if (ok) onConfirm()
      return
    }
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: confirmLabel, style: 'destructive', onPress: onConfirm },
    ])
  }

  function handleSignOut() {
    confirmDestructive(
      'Sign Out?',
      'Your cloud backup is safe. Signing out clears your personal data from this device so the next person on it can’t see it.',
      'Sign Out',
      async () => {
        // Unsynced edits can't be pushed once signed out; try now (best effort).
        try { await pushBeforeSignOut(db) } catch (err) { console.warn('[profile] push before sign-out failed:', err) }
        // Forget the account id and stop analytics until the next person's own consent applies.
        resetAnalytics()
        // RevenueCat forgets the account and this device starts free (never throws).
        await signOutPremium(db)
        // The next person on this device never sees what was searched.
        await clearRecentSearches()
        if (Platform.OS === 'web') {
          try {
            await clearWebData()
          } catch (err) {
            console.warn('[profile] web sign-out wipe failed:', err)
          }
          return
        }
        try {
          await clearLocalAccountData(db)
        } catch (err) {
          console.warn('[profile] local sign-out wipe failed:', err)
        }
        try {
          await supabase.auth.signOut()
        } catch (err) {
          console.warn('[profile] signOut failed:', err)
        }
        leaveSignedOut(postSignOutRoute)
      },
    )
  }

  // Web reset is a FULL wipe: clearWebData() deletes IndexedDB('iskotify') +
  // sb-* localStorage keys, signs out, and hard-reloads to /auth/sign-in.
  // Native clears every study table (services/resetStudyData.ts; notes are
  // kept) + signOut + route.
  const resetTitle = Platform.OS === 'web' ? 'Clear data & start over?' : 'Reset App Data?'
  const resetMessage = Platform.OS === 'web'
    ? 'This will permanently delete ALL local data in this browser (progress, focus listings, settings) and sign you out. Your cloud backup (if you signed in) is unaffected.'
    : 'This permanently deletes all your study data on this device: progress, practice sessions, answer history, flashcard reviews, study plan, focus list and settings. It also signs you out. Your notes are kept; you can delete them from Notes. Want a copy? Use Export Data first. Your cloud backup (if you signed in) is unaffected.'

  function handleResetAppData() {
    confirmDestructive(
      resetTitle,
      resetMessage,
      Platform.OS === 'web' ? 'Clear & start over' : 'Reset Everything',
      async () => {
        resetAnalytics()
        await signOutPremium(db)
        // Before the web wipe: it hard-reloads the page.
        await clearRecentSearches()
        if (Platform.OS === 'web') {
          try {
            await clearWebData()
          } catch (err) {
            console.warn('[profile] web reset failed:', err)
          }
          return
        }
        try {
          await resetStudyData(db)
          await supabase.auth.signOut()
        } catch (err) {
          console.warn('[profile] reset failed:', err)
        }
        leaveSignedOut(postSignOutRoute)
      },
    )
  }

  const signedIn = hasSession || !!profile.googleId

  // "Grade 11 · UPLB · Quezon City": only the parts the student has filled in.
  const subtitle = [
    profile.gradeLevel ? `Grade ${profile.gradeLevel}` : null,
    profile.school && profile.school !== '—' ? profile.school : null,
    profile.city || null,
  ].filter(Boolean).join(' · ')

  // ── Header card ─────────────────────────────────────────────────────────────
  let identity: React.ReactNode
  if (status === 'loading') {
    identity = (
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Skeleton accessible label="Loading your profile" width={60} height={60} radius={radius.capsule} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <Skeleton width="60%" height={22} />
            <Skeleton width="40%" height={14} />
          </View>
        </View>
      </Card>
    )
  } else if (status === 'error') {
    identity = (
      <Card>
        <ErrorState title="Couldn't load your profile" onRetry={retry} />
      </Card>
    )
  } else {
    identity = (
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Avatar name={profile.fullName} size={60} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text role="title3" numberOfLines={2} maxFontSizeMultiplier={1.6}>{profile.fullName}</Text>
            {subtitle ? (
              <Text role="subheadline" color={t.textSecondary} numberOfLines={2}>{subtitle}</Text>
            ) : null}
            <Text role="footnote" color={t.textSecondary} numberOfLines={1}>
              {profile.listingTitle}
            </Text>
          </View>
        </View>

        {profile.googleId ? (
          <View
            style={{
              flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
              marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: t.divider,
            }}
          >
            <View {...decorative}>
              <Lineicons icon={GoogleOutlined} size={18} color={t.textSecondary} />
            </View>
            <Text role="footnote" color={t.textSecondary} numberOfLines={1} style={{ flex: 1 }}>
              {profile.email}
            </Text>
            <View
              style={{
                backgroundColor: t.successSurface, borderWidth: 1, borderColor: t.successBorder,
                borderRadius: radius.capsule, paddingHorizontal: spacing.sm, paddingVertical: 2,
              }}
            >
              <Text role="caption" color={t.successStrong} maxFontSizeMultiplier={1.6} style={{ fontWeight: '600' }}>
                Signed in
              </Text>
            </View>
          </View>
        ) : null}
      </Card>
    )
  }

  const primary = (
    <View style={{ gap: spacing.xxl }}>
      <View style={{ gap: spacing.md }}>
        {identity}

        {/* Sign-in entry — only for users who skipped auth at startup.
            Routes to the EXISTING auth flow; no duplicated OAuth code. The
            screen's one primary action. */}
        {status === 'ready' && !signedIn ? (
          <Card>
            <Text role="headline">Back up your progress</Text>
            <Text role="footnote" color={t.textSecondary} style={{ marginTop: spacing.xs, marginBottom: spacing.md }}>
              Save your data and restore it on any device
            </Text>
            <Button
              label="Sign in with Google"
              accessibilityLabel="Sign in with Google to back up your progress"
              icon={<Lineicons icon={GoogleOutlined} size={18} color={t.textInverse} />}
              onPress={() => router.push(signInRoute)}
            />
          </Card>
        ) : null}
      </View>

      {/* Study: the exams in focus (drag or step to reorder), then reminders. */}
      <View style={{ gap: spacing.xl }}>
        <View style={{ gap: spacing.sm - 2 }}>
          <Text role="footnote" color={t.textSecondary} {...heading(2)} style={{ paddingHorizontal: spacing.lg }}>
            Exams in focus
          </Text>
          <View style={{ backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden' }}>
            {focusListingsData.length === 0 ? (
              <Text role="footnote" color={t.textSecondary} style={{ padding: spacing.lg }}>
                No exams in focus yet. Tap Add more to pick one.
              </Text>
            ) : (
              focusListingsData.map((item, idx) => (
                <FocusListItem
                  key={item.slug}
                  item={item}
                  index={idx}
                  total={focusListingsData.length}
                  onMoveUp={() => void moveListing(item.slug, 'up')}
                  onMoveDown={() => void moveListing(item.slug, 'down')}
                  onRemove={() => void removeListing(item.slug)}
                  isDragging={draggingSlug === item.slug}
                  onDragStart={() => setDraggingSlug(item.slug)}
                />
              ))
            )}
            <View style={{ borderTopWidth: focusListingsData.length > 0 ? 1 : 0, borderTopColor: t.divider }}>
              <InsetRow title="Add more" icon={PlusOutlined} onPress={() => closeTo('/(tabs)/explore')} />
            </View>
          </View>
          {focusListingsData.length > 1 ? (
            <Text role="footnote" color={t.textSecondary} style={{ paddingHorizontal: spacing.lg }}>
              Long-press an exam to drag it, or use the up and down buttons.
            </Text>
          ) : null}
        </View>

        <InsetGroup header="Study" headerLevel={2} inset={false} footer={remindersSupported ? 'A daily practice nudge, plus exam countdowns.' : undefined}>
          {remindersSupported ? (
            <InsetRow
              title="Study reminders"
              subtitle={remindersOn ? `Daily at ${formatHour(dailyReminderHour)}` : 'Off'}
              icon={Bell1Outlined}
              switchValue={remindersOn}
              onSwitchChange={() => void toggleReminders(reminderListings)}
            />
          ) : null}
          <InsetRow
            title="Progress and analytics"
            subtitle="Readiness, accuracy, pace and mistakes"
            icon={TrendUp1Outlined}
            onPress={() => closeTo('/(tabs)/progress')}
          />
          <InsetRow
            title="Scholarship profile"
            subtitle={profile.scholarshipIncomplete ? 'Add income, GWA and province for better matches' : 'Complete. Powering your scholarship matches'}
            icon={GraduationCap1Outlined}
            iconTone={profile.scholarshipIncomplete ? 'warning' : 'success'}
            onPress={() => router.push('/profile/scholarship-info')}
          />
        </InsetGroup>
      </View>

      {/* Target Courses — editable; lets older-onboarding users add courses later */}
      <TargetCoursesCard />
    </View>
  )

  const accessEnd = premium.expiresAt === null ? null : formatAccessDate(premium.expiresAt)
  const accessLine = !accessEnd ? 'Unlimited practice and full mocks'
    : premium.isPremium ? `Full Access until ${accessEnd}` : `Ended on ${accessEnd}. Tap to renew`

  const secondary = (
    <View style={{ gap: spacing.xl }}>
      {premium.enabled || signedIn ? <InsetGroup header="Account" headerLevel={2} inset={false}>
        {premium.enabled ? (
          <InsetRow
            title="Iskotify Full Access"
            subtitle={accessLine}
            icon={Crown3Outlined}
            iconTone={premium.isPremium ? 'success' : 'accent'}
            trailing={premium.isPremium ? <Badge label="Active" tone="success" /> : undefined}
            accessibilityLabel={premium.isPremium ? `Iskotify Full Access, active. ${accessLine}` : undefined}
            onPress={() => router.push('/upgrade?from=profile')}
          />
        ) : null}
        {/* Signing out wipes the device. A guest has no cloud copy, so they never see it. */}
        {signedIn ? (
          <InsetRow
            title="Sign Out"
            subtitle="Sign out on this device"
            icon={ExitOutlined}
            iconTone="danger"
            destructive
            chevron={false}
            onPress={handleSignOut}
          />
        ) : null}
      </InsetGroup> : null}

      <InsetGroup header="Help" headerLevel={2} inset={false}>
        <InsetRow title="Leave feedback" icon={Comment1Outlined} iconTone="neutral" onPress={() => router.push('/settings/leave-feedback')} />
        <InsetRow title="Report a bug" icon={Bug1Outlined} iconTone="neutral" onPress={() => router.push('/settings/report-bug')} />
        <InsetRow title="Privacy policy" icon={Shield2Outlined} iconTone="neutral" onPress={() => router.push('/privacy')} />
        <InsetRow title="Terms of service" icon={ClipboardOutlined} iconTone="neutral" onPress={() => router.push('/terms')} />
      </InsetGroup>

      {/* The name "Your data" is in the Privacy Policy, the Terms and iskotify.ph/delete-account. */}
      <InsetGroup header="Your data" headerLevel={2} inset={false} footer={signedIn
        ? 'Signing out clears this device. Your cloud backup stays. Reset and delete cannot be undone.'
        : 'Your progress is saved on this device only. Reset cannot be undone.'}>
        <InsetRow
          title="Export Data"
          subtitle="Save your preferences as a JSON file"
          icon={Download1Outlined}
          iconTone="neutral"
          onPress={handleExport}
        />
        <InsetRow
          title="Import Data"
          subtitle="Restore from a previously exported JSON file"
          icon={Upload1Outlined}
          iconTone="neutral"
          onPress={handleImport}
        />
        <InsetRow
          title={Platform.OS === 'web' ? 'Clear data & sign out' : 'Reset App Data'}
          subtitle={Platform.OS === 'web'
            ? 'Permanently delete all local data in this browser and start over'
            : 'Delete your study data on this device. Notes are kept'}
          icon={Trash3Outlined}
          iconTone="danger"
          destructive
          chevron={false}
          onPress={handleResetAppData}
        />
        {signedIn ? (
          <InsetRow
            title="Delete account"
            subtitle="Permanently delete your account, backup and reports"
            icon={Trash3Outlined}
            iconTone="danger"
            destructive
            chevron={false}
            onPress={() => setDeleteOpen(true)}
          />
        ) : null}
      </InsetGroup>
    </View>
  )

  return (
    <Screen
      // Not a tab any more: no bar to clear. The native sheet has its own top
      // edge (grabber), so only the web push keeps the top safe area.
      edges={Platform.OS === 'web' ? ['top'] : []}
      width={bp === 'expanded' ? 'wide' : 'reading'}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={t.accent}
          colors={[t.accent]}
          progressBackgroundColor={t.surface}
        />
      }
    >
      {/* Profile opens from the avatar (not a tab). Web: a page with Back.
          Native: a sheet with a Done button (VoiceOver can't reach the grabber). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg }}>
        {Platform.OS === 'web' ? (
          <View style={{ marginLeft: -spacing.sm }}>
            <IconButton
              icon={ArrowLeftOutlined}
              label="Back"
              tone="primary"
              onPress={() => (router.canGoBack?.() ? router.back() : router.replace('/'))}
            />
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text role="title1" {...heading(1)} maxFontSizeMultiplier={1.4}>Profile</Text>
        </View>
        <WebRefreshButton onRefresh={webRefresh} refreshing={refreshing} iconOnly={bp === 'compact'} />
        <IconButton icon={Gear1Outlined} label="Settings" onPress={() => router.push('/settings')} />
        {Platform.OS === 'web' ? null : (
          <Button
            label="Done"
            variant="ghost"
            size="sm"
            onPress={() => (router.canDismiss?.() ? router.dismiss() : router.replace('/'))}
          />
        )}
      </View>

      <TwoColumn primary={primary} secondary={secondary} />

      <DeleteAccountSheet
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false)
          void clearRecentSearches()
          if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.replace) {
            window.location.replace('/auth/sign-in')
            return
          }
          leaveSignedOut(postSignOutRoute)
        }}
      />
    </Screen>
  )
}

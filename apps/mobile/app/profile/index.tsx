import { useState, useEffect, useCallback, useRef } from 'react'
import { View, RefreshControl, Platform } from 'react-native'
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
  PlusOutlined,
} from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { AfterStart } from '../../components/AfterStart'
import { useDb } from '../../hooks/useDb'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { useRefresh } from '../../hooks/useRefresh'
import { useFocusListings, type FocusListing } from '../../hooks/useFocusListings'
import { useNotifications } from '../../hooks/useNotifications'
import { useHomeStats } from '../../hooks/useHomeStats'
import { exportUserData, importUserData } from '../../services/export'
import { confirmAction, notify } from '../../utils/confirmAction'
import { confirmRemoveFocus } from '../../utils/confirmRemoveFocus'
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
import { hasSheetEdge } from '../../components/ui/sheetRoute'
import { TwoColumn } from '../../components/ui/TwoColumn'
import { Card } from '../../components/ui/Card'
import { IconTile, InsetGroup, InsetRow } from '../../components/ui/InsetGroup'
import { FadeIn } from '../../components/ui/FadeIn'
import { OpenChevron } from '../../components/ui/OpenChevron'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ui/ErrorState'
import { Text } from '../../components/ui/Text'
import { PressableScale } from '../../components/ui/Pressable'
import { WebRefreshButton } from '../../components/ui/WebRefreshButton'
import { UpdatedAgo } from '../../components/ui/UpdatedAgo'
import { decorative, focusRing, heading } from '../../components/ui/a11y'
import { layout, radius, spacing } from '../../theme/tokens'
import { signOutDevice } from '../../services/deviceSession'
import { pushBeforeSignOut, clearLocalAccountData } from '../../services/sync'
import { usePremium } from '../../hooks/usePremium'
import { formatAccessDate } from '../../utils/premiumLimits'
import { remindersSupported } from '../../utils/remindersSupported'
import { titleParts } from '../../utils/listingTitle'
import { formatHour } from '../../utils/formatHour'
import { RemindersBlocked } from '../../components/reminders/RemindersBlocked'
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

// ── Focus item: its place, then arrows and remove ───────────────────────────

function FocusListItem({
  item, index, total, onMoveUp, onMoveDown, onRemove,
}: {
  item: FocusListing
  index: number
  total: number
  onMoveUp: () => void
  onMoveDown: () => void
  onRemove: () => void
}) {
  const { theme: t } = useTheme()
  const isFirst = index === 0
  const isLast = index === total - 1

  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: layout.rowMinHeight + 12,
        paddingLeft: spacing.lg, paddingRight: spacing.sm, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: t.divider,
      }}
    >
      {/* Badge pins itself to flex-start; the wrapper centres it in the row. */}
      <View style={{ alignSelf: 'center' }}>
        <Badge label={`#${item.priority}`} tone="accent" />
      </View>

      <Text role="body" numberOfLines={2} style={{ flex: 1, marginLeft: spacing.xs }}>
        {titleParts(item.title).lead}
      </Text>

      <IconButton icon={ChevronUpOutlined} label={`Move ${item.title} up`} onPress={onMoveUp} disabled={isFirst} />
      <IconButton icon={ChevronDownOutlined} label={`Move ${item.title} down`} onPress={onMoveDown} disabled={isLast} />
      <IconButton icon={XmarkOutlined} label={`Remove ${item.title} from your focus list`} onPress={onRemove} />
    </View>
  )
}

// ── Your data: one row that opens in place ──────────────────────────────────

/**
 * A level-2 heading that holds its own disclosure button (APG accordion). The
 * rows it opens sit in their own group underneath.
 */
function DataSection({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
  const { theme: t } = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <View style={{ gap: spacing.sm }}>
      <View {...heading(2)}>
        <PressableScale
          onPress={() => setOpen(v => !v)}
          accessibilityRole="button"
          accessibilityLabel={`Your data, ${subtitle}`}
          aria-expanded={open}
          style={({ pressed, hovered, focused }) => [
            {
              flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.rowMinHeight + 12,
              paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.group, borderCurve: 'continuous',
              backgroundColor: pressed ? t.surface2 : hovered ? t.surfaceSubtle : t.surface,
            },
            focusRing(t.focusRing, focused),
          ]}
        >
          <IconTile icon="sync" tone="neutral" />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text role="body">Your data</Text>
            <Text role="subheadline" color={t.textSecondary}>{subtitle}</Text>
          </View>
          <OpenChevron open={open} />
        </PressableScale>
      </View>
      {open ? <FadeIn>{children}</FadeIn> : null}
    </View>
  )
}

// ── Main screen ──────────────────────────────────────────────────────────────

/**
 * Profile (opened from the avatar; not a tab). The identity card leads, then
 * the focus list, study settings and target courses; account actions and "Your
 * data" (folded) on the right on desktop, stacked on phones. Progress is a tab
 * and has no row here.
 */
// Profile is a sheet over the tabs on native (a push on web). Going to a tab
// closes it first, so a second set of tabs is never stacked under the sheet.
function closeTo(href: '/(tabs)/explore') {
  if (router.canDismiss?.()) router.dismiss()
  router.navigate(href)
}

// After sign-out / reset / delete: clear the whole stack (the sheet and the
// tabs under it), then land on the signed-out screen.
function leaveSignedOut(href: Parameters<typeof router.replace>[0]) {
  if (router.canDismiss?.()) router.dismissAll()
  router.replace(href)
}

function Profile() {
  const db = useDb()
  // P3: the Full Access row exists only with the paywall flag on.
  const premium = usePremium()
  const bp = useBreakpoint()
  const [profile, setProfile] = useState<ProfileData>(DEFAULT)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const { focusListings: focusListingsData, moveListing, removeListing } = useFocusListings()
  const { theme: t } = useTheme()
  // Signed in = a live Supabase session OR a stored Google identity. Web
  // email/password students have a session but no Google id.
  const [hasSession, setHasSession] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Study reminders: the same master switch as Settings > Notifications.
  const { focusedListings: reminderListings } = useHomeStats()
  const { enabled: remindersOn, blocked: remindersBlocked, toggle: toggleReminders, dailyReminderHour } = useNotifications(reminderListings)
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

  const { refreshing, refresh: onRefresh } = useRefresh(loadProfile)

  const retry = useCallback(() => {
    setStatus('loading')
    void loadProfile()
  }, [loadProfile])

  async function handleExport() {
    try {
      const result = await exportUserData(db)
      if (result.status === 'saved') {
        notify('Export complete', `Saved as ${result.filename}`)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export data. Please try again.'
      notify('Export failed', msg)
    }
  }

  async function handleImport() {
    try {
      await importUserData(db)
      void loadProfile()
      notify('Import successful', 'Your data has been restored.')
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not import data.'
      notify('Import failed', msg)
    }
  }

  // On web, sign-out routes to /auth/sign-in (the web login screen).
  // On native, it routes to /landing (the native welcome/Google sign-in screen).
  const postSignOutRoute = Platform.OS === 'web' ? '/auth/sign-in' : '/landing'
  // Sign-IN entry (for users who skipped auth at startup) reuses the existing auth flow.
  const signInRoute = postSignOutRoute

  async function signOutNow() {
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
      await signOutDevice()
    } catch (err) {
      console.warn('[profile] signOut failed:', err)
    }
    leaveSignedOut(postSignOutRoute)
  }

  function handleSignOut() {
    confirmAction(
      'Sign out?',
      'Your cloud backup is safe. Signing out clears your personal data from this device so the next person on it can’t see it.',
      'Sign out',
      async () => {
        // Unsynced edits can't be pushed once signed out; try now.
        if (await pushBeforeSignOut(db)) return signOutNow()
        confirmAction(
          'Some work isn’t backed up yet',
          'Your latest changes are only on this device, and signing out removes them. Connect to the internet and try again to keep them.',
          'Sign out anyway',
          () => void signOutNow(),
          { destructive: true, cancelLabel: 'Stay signed in' },
        )
      },
      { destructive: true },
    )
  }

  // Web reset is a FULL wipe: clearWebData() deletes IndexedDB('iskotify') +
  // sb-* localStorage keys, signs out, and hard-reloads to /auth/sign-in.
  // Native clears every study table (services/resetStudyData.ts; notes are
  // kept) + signOut + route.
  const resetTitle = Platform.OS === 'web' ? 'Clear data & start over?' : 'Reset app data?'
  const resetMessage = Platform.OS === 'web'
    ? 'This will permanently delete ALL local data in this browser (progress, focus listings, settings) and sign you out. Your cloud backup (if you signed in) is unaffected.'
    : 'This permanently deletes all your study data on this device: progress, practice sessions, answer history, flashcard reviews, study plan, focus list and settings. It also signs you out. Your notes are kept; you can delete them from Notes. Want a copy? Use Export data first. Your cloud backup (if you signed in) is unaffected.'

  function handleResetAppData() {
    confirmAction(
      resetTitle,
      resetMessage,
      Platform.OS === 'web' ? 'Clear & start over' : 'Reset everything',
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
          await signOutDevice()
        } catch (err) {
          console.warn('[profile] reset failed:', err)
        }
        leaveSignedOut(postSignOutRoute)
      },
      { destructive: true },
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
        <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
          <Skeleton accessible label="Loading your profile" width={72} height={72} radius={radius.capsule} />
          <Skeleton width="60%" height={28} />
          <Skeleton width="40%" height={16} />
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
      <Card elevated>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
          <Avatar name={profile.fullName} size={72} />
          <View style={{ alignSelf: 'stretch', gap: spacing.xs }}>
            <Text role="title1" numberOfLines={3} maxFontSizeMultiplier={1.5} style={{ textAlign: 'center' }}>{profile.fullName}</Text>
            {subtitle ? (
              <Text role="subheadline" color={t.textSecondary} numberOfLines={3} style={{ textAlign: 'center' }}>{subtitle}</Text>
            ) : null}
            <Text role="subheadline" color={t.textSecondary} numberOfLines={2} style={{ textAlign: 'center' }}>
              {titleParts(profile.listingTitle).lead}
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

      {/* Study: the exams in focus (arrows to reorder), then reminders. */}
      <View style={{ gap: spacing.xl }}>
        <View style={{ gap: spacing.sm - 2 }}>
          <Text role="footnote" color={t.textSecondary} {...heading(2)} style={{ paddingHorizontal: spacing.lg }}>
            Your focus
          </Text>
          <View style={{ backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden' }}>
            {focusListingsData.length === 0 ? (
              <Text role="footnote" color={t.textSecondary} style={{ padding: spacing.lg }}>
                Nothing in focus yet. Tap Add more to pick an exam or scholarship.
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
                  onRemove={() => confirmRemoveFocus(() => void removeListing(item.slug))}
                />
              ))
            )}
            <View style={{ borderTopWidth: focusListingsData.length > 0 ? 1 : 0, borderTopColor: t.divider }}>
              <InsetRow title="Add more" icon={PlusOutlined} onPress={() => closeTo('/(tabs)/explore')} />
            </View>
          </View>
          {focusListingsData.length > 1 ? (
            <Text role="footnote" color={t.textSecondary} style={{ paddingHorizontal: spacing.lg }}>
              Use the arrows to choose which one comes first.
            </Text>
          ) : null}
        </View>

        <InsetGroup header="Study" headerLevel={2} inset={false} footer={remindersSupported ? 'A daily practice nudge, plus exam countdowns.' : undefined}>
          {remindersSupported ? (
            <InsetRow
              title="Study reminders"
              subtitle={remindersOn ? `Daily at ${formatHour(dailyReminderHour)}` : 'Off'}
              icon="bell"
              switchValue={remindersOn}
              onSwitchChange={() => void toggleReminders(reminderListings)}
            />
          ) : null}
          <InsetRow
            title="Scholarship profile"
            subtitle={profile.scholarshipIncomplete ? 'Add details for better matches' : 'Complete'}
            icon="scholarship"
            iconTone={profile.scholarshipIncomplete ? 'warning' : 'success'}
            onPress={() => router.push('/profile/scholarship-info')}
          />
        </InsetGroup>
        {remindersBlocked ? <RemindersBlocked /> : null}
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
            icon="crown"
            iconTone={premium.isPremium ? 'success' : 'accent'}
            trailing={premium.isPremium ? <Badge label="Active" tone="success" /> : undefined}
            accessibilityLabel={premium.isPremium ? `Iskotify Full Access, active. ${accessLine}` : undefined}
            onPress={() => router.push('/upgrade?from=profile')}
          />
        ) : null}
        {/* Signing out wipes the device. A guest has no cloud copy, so they never see it. */}
        {signedIn ? (
          <InsetRow
            title="Sign out"
            subtitle="Clears this device. Your cloud backup stays."
            icon={ExitOutlined}
            iconTone="danger"
            destructive
            chevron={false}
            onPress={handleSignOut}
          />
        ) : null}
      </InsetGroup> : null}

      {/* The Privacy Policy and the Terms name "Your data", "Export data" and "Reset app data": change them together. */}
      <DataSection subtitle={signedIn ? 'Export, import, reset or delete' : 'Your progress is saved on this device only'}>
        <InsetGroup inset={false} footer={signedIn ? 'Reset and delete cannot be undone.' : 'Reset cannot be undone.'}>
          <InsetRow
            title="Export data"
            subtitle="Save your preferences as a JSON file"
            icon={Download1Outlined}
            iconTone="neutral"
            onPress={handleExport}
          />
          <InsetRow
            title="Import data"
            subtitle="Restore from a previously exported JSON file"
            icon={Upload1Outlined}
            iconTone="neutral"
            onPress={handleImport}
          />
          <InsetRow
            title={Platform.OS === 'web' ? 'Clear data & sign out' : 'Reset app data'}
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
      </DataSection>
    </View>
  )

  return (
    <Screen
      // Not a tab any more: no bar to clear. The iOS sheet has its own top edge
      // (grabber); the full page on web and Android keeps the top safe area.
      edges={hasSheetEdge() ? [] : ['top']}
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
        <WebRefreshButton onRefresh={onRefresh} refreshing={refreshing} iconOnly={bp === 'compact'} />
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
      <View style={{ paddingTop: spacing.xl }}><UpdatedAgo /></View>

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

export default function ProfileScreen() {
  return <AfterStart><Profile /></AfterStart>
}

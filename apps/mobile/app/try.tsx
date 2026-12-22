/**
 * /try: the web glimpse (P4). Iskotify has no iOS app yet, so a signed-out
 * web visitor can take the free diagnostic without an account, then is
 * invited to create a free one (the results screen does that).
 *
 * Reachable signed out on web only (utils/webEntryTarget.ts GUEST_ROUTES);
 * signed in, the gate sends the student into the app. Nothing here is saved to
 * an account: the run stays in this browser and is merged into the account the
 * visitor creates (services/guestPreview.ts). The diagnostic is free, so no
 * upgrade UI appears, paywall or not.
 */
import { useEffect, useRef, useState } from 'react'
import { View, Text } from 'react-native'
import { router } from 'expo-router'
import { Locked1Outlined, StopwatchOutlined, User4Outlined } from '@lineiconshq/free-icons'
import { Screen } from '../components/ui/Screen'
import { PageTitle } from '../components/ui/PageTitle'
import { Button } from '../components/ui/Button'
import { Skeleton } from '../components/ui/Skeleton'
import { Glass } from '../components/ui/Glass'
import { ChoiceGroup, ChoiceRow } from '../components/onboarding/ChoiceRow'
import { InsetGroup, InsetRow } from '../components/ui/InsetGroup'
import { LegalLine } from '../components/consent/LegalLinks'
import { heading } from '../components/ui/a11y'
import { useTheme } from '../theme/ThemeContext'
import { radius, spacing, iosTextStyle } from '../theme/tokens'
import { useDb } from '../hooks/useDb'
import { useSafeInsets } from '../hooks/useSafeInsets'
import { contentMaxWidth, pagePadding, useBreakpoint } from '../hooks/useBreakpoint'
import { useGuestMode } from '../hooks/useGuestMode'
import { listRunnableBlueprints } from '../services/examBlueprints'
import {
  buildGuestExamOptions, guestDiagnosticHref, guestExamCaption, type GuestExamOption,
} from '../utils/guestPreview'

const FACTS = [
  'A short timed diagnostic: one minute per question, in the exam’s own sections.',
  'Nothing is saved to an account. You don’t need one to try it.',
  'Your results stay on this device. Create a free account afterwards to keep them.',
] as const
const FACT_ICONS = [StopwatchOutlined, User4Outlined, Locked1Outlined] as const
/** Shown before "more exams": the whole list is about 15 rows. */
const FIRST_EXAMS = 5

/** The exams to choose from: the first few, the rest one press away. */
function ExamPicker({ options, selected, onSelect }: {
  options: GuestExamOption[]
  selected: string
  onSelect: (slug: string) => void
}) {
  const { theme: t } = useTheme()
  const [showAll, setShowAll] = useState(false)
  const firstAdded = useRef<View>(null)
  // "Show more" goes away when pressed: focus moves on to the first exam it added.
  useEffect(() => { if (showAll) firstAdded.current?.focus() }, [showAll])
  const shown = showAll ? options : options.slice(0, FIRST_EXAMS)
  const more = options.length - shown.length

  return (
    <View style={{ gap: spacing.md }}>
      <Text {...heading(2)} style={iosTextStyle('title3', t.textPrimary)} maxFontSizeMultiplier={2}>Choose your exam</Text>
      <ChoiceGroup accessibilityRole="radiogroup" accessibilityLabel="Choose your exam">
        {shown.map((o, i) => (
          <ChoiceRow
            key={o.slug}
            ref={i === FIRST_EXAMS ? firstAdded : undefined}
            mode="radio"
            label={o.acronym}
            description={`${o.name}. ${guestExamCaption(o)}`}
            accessibilityLabel={`${o.acronym}, ${o.name}`}
            selected={selected === o.slug}
            onPress={() => onSelect(o.slug)}
          />
        ))}
      </ChoiceGroup>
      {more > 0 ? (
        <Button
          label={`Show ${more} more ${more === 1 ? 'exam' : 'exams'}`}
          variant="ghost"
          onPress={() => setShowAll(true)}
          fullWidth
        />
      ) : null}
    </View>
  )
}

export default function TryScreen() {
  const db = useDb()
  const { theme: t } = useTheme()
  const { mode, catalogReady } = useGuestMode()
  const [options, setOptions] = useState<GuestExamOption[] | null>(null)
  const [selected, setSelected] = useState('upcat')
  const insets = useSafeInsets()
  const bp = useBreakpoint()

  // A signed-in student has the whole app: send them in.
  useEffect(() => {
    if (mode === 'member') router.replace('/(tabs)')
  }, [mode])

  // The exam list is read once the catalog has synced (a fresh browser has none).
  useEffect(() => {
    if (mode !== 'guest' || !catalogReady) return
    let alive = true
    listRunnableBlueprints(db)
      .then(runnable => { if (alive) setOptions(buildGuestExamOptions(runnable)) })
      .catch(e => {
        console.warn('[try] exam list failed, offering UPCAT only:', e)
        if (alive) setOptions(buildGuestExamOptions([]))
      })
    return () => { alive = false }
  }, [db, mode, catalogReady])

  const signIn = () => router.replace('/auth/sign-in')

  if (mode === 'held') {
    return (
      <Screen>
        <View style={{ gap: spacing.xl, paddingTop: spacing.lg }}>
          <PageTitle
            title="Sign in to continue"
            lead="This browser still holds an Iskotify account that signed out. Sign in to use it, or open a private window to try the diagnostic as a guest."
          />
          <Button label="Sign in" onPress={signIn} size="lg" fullWidth />
        </View>
      </Screen>
    )
  }

  const ready = mode === 'guest' && catalogReady && options !== null
  const chosen = options?.find(o => o.slug === selected)

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen>
        <View style={{ gap: spacing.xxl, paddingTop: spacing.lg }}>
          <PageTitle
            title="Try a free diagnostic"
            lead="See where you stand for your entrance exam before you make an account."
          />

          <InsetGroup inset={false} header="How it works">
            {FACTS.map((f, i) => (
              <InsetRow key={f} title={f} icon={FACT_ICONS[i]} numberOfLines={4} />
            ))}
          </InsetGroup>

          {!ready ? (
            <View accessible accessibilityLabel="Getting the questions ready" aria-busy style={{ gap: spacing.md }}>
              <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={2}>Getting the questions ready…</Text>
              <Skeleton height={64} radius={radius.group} />
              <Skeleton height={64} radius={radius.group} />
            </View>
          ) : (
            <ExamPicker options={options} selected={selected} onSelect={setSelected} />
          )}

          <Button label="I have an account. Sign in" variant="ghost" onPress={signIn} fullWidth />
        </View>
      </Screen>

      {/* Pinned: the start is in reach however long the list is. */}
      {ready ? (
        <Glass variant="header" testID="try-start-bar" style={{ borderTopWidth: 1, borderTopColor: t.divider }}>
          <View
            style={{
              width: '100%', maxWidth: bp === 'compact' ? undefined : contentMaxWidth('reading'), alignSelf: 'center',
              paddingHorizontal: pagePadding(bp), paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, gap: spacing.sm,
            }}
          >
            <Button
              label={`Start ${chosen?.acronym ?? 'the'} diagnostic`}
              onPress={() => router.push(guestDiagnosticHref(selected))}
              size="lg"
              fullWidth
            />
            <LegalLine verb="starting" />
          </View>
        </Glass>
      ) : null}
    </View>
  )
}

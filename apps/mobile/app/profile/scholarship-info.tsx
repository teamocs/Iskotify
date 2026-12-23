import { useState, useEffect, useMemo, useCallback } from 'react'
import { View, Text, TextInput, ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { KeyboardScroll } from '../../components/ui/KeyboardScroll'
import { useDb } from '../../hooks/useDb'
import { getSettings, updateSettings } from '../../services/settings'
import { grantSensitiveConsent } from '../../services/consent'
import { hasSensitiveConsent } from '../../utils/consent'
import { SensitiveConsentToggle } from '../../components/consent/SensitiveConsentToggle'
import { WithdrawSensitiveButton } from '../../components/consent/WithdrawSensitiveButton'
import { pushUserData } from '../../services/sync'
import type { IncomeBracket } from '../../utils/scholarshipMatch'
import { PH_PROVINCES } from '../../data/phProvinces'
import { useTheme } from '../../theme/ThemeContext'
import { AfterStart } from '../../components/AfterStart'
import { checkGwaText } from '../../utils/estimatorInputs'
import { spacing, radius, iosTextStyle } from '../../theme/tokens'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { PageTitle } from '../../components/ui/PageTitle'
import { heading } from '../../components/ui/a11y'
import { PressableScale } from '../../components/ui/Pressable'
import { DetailTopBar, goBackOr } from '../../components/explore/DetailTopBar'
import { useBreakpoint, pagePadding, contentMaxWidth } from '../../hooks/useBreakpoint'
import { FilterChip } from '../../components/ui/Chip'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ui/ErrorState'
import { SchoolPicker } from '../../components/SchoolPicker'
import { TargetCoursesCard } from '../../components/TargetCoursesCard'
import { canonicalizeRegion } from '../../utils/region'
import { invalidate } from '../../services/queryCache'
import { SCHOLARSHIP_PROMPT_KEY } from '../../components/home/scholarshipPromptState'

const INCOME_OPTIONS: { label: string; value: IncomeBracket | null }[] = [
  { label: '₱100k or below / yr', value: '<=100k' },
  { label: '₱100k–₱300k', value: '100k-300k' },
  { label: '₱300k–₱600k', value: '300k-600k' },
  { label: '₱600k–₱1.2M', value: '600k-1.2M' },
  { label: 'Above ₱1.2M', value: '>1.2M' },
  { label: 'Prefer not to say', value: null },
]

function ScholarshipInfo() {
  const db = useDb()
  const { theme: t } = useTheme()
  // A form reads best at the 720 reading measure on tablets and desktop.
  const bp = useBreakpoint()
  const column = bp === 'compact' ? null : { maxWidth: contentMaxWidth('reading'), alignSelf: 'center' as const }

  const [incomeBracket, setIncomeBracket] = useState<IncomeBracket | null>(null)
  const [incomePreferNotToSay, setIncomePreferNotToSay] = useState(false)
  const [gwaText, setGwaText] = useState('')
  const [gwaError, setGwaError] = useState<string | null>(null)
  // Income and GWA are sensitive: they are only asked for (and used) after a separate opt-in.
  const [consented, setConsented] = useState(false)
  const [province, setProvince] = useState('')
  const [provinceQuery, setProvinceQuery] = useState('')
  // The school moved here from onboarding (P4). Written only when changed, so
  // saving the other fields never touches a school set elsewhere.
  const [school, setSchool] = useState('')
  const [schoolRegion, setSchoolRegion] = useState('')
  const [schoolChanged, setSchoolChanged] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  // A failed load must not look like an empty form: saving it would wipe the
  // student's real values.
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadKey, setLoadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        setLoadFailed(false)
        const s = await getSettings(db)
        if (cancelled) return
        setConsented(hasSensitiveConsent(s))
        setIncomeBracket(s.incomeBracket)
        // A saved null income with the rest filled in reads as "prefer not to say".
        setIncomePreferNotToSay(s.incomeBracket === null && (s.gwa != null || !!s.province))
        setGwaText(s.gwa != null ? String(s.gwa) : '')
        setProvince(s.province ?? '')
        setProvinceQuery(s.province ?? '')
        setSchool(s.school ?? '')
        setSchoolRegion(s.schoolRegion ?? '')
        setSchoolChanged(false)
      } catch (e) {
        console.warn('[scholarship-info] load error:', e)
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoaded(true)
      }
    })()
    return () => { cancelled = true }
  }, [db, loadKey])

  // Courses save themselves (TargetCoursesCard), without a Save: re-read
  // Today's scholarship-profile prompt on the way out so it never lists them stale.
  useEffect(() => () => invalidate(SCHOLARSHIP_PROMPT_KEY), [])

  const labelStyle = useMemo(() => [{ ...iosTextStyle('footnote', t.textPrimary), fontWeight: '600' as const }, { marginBottom: spacing.sm }], [t])
  const hintStyle = useMemo(() => [iosTextStyle('footnote', t.textSecondary), { marginBottom: spacing.sm }], [t])
  // Control boundary: textTertiary clears 3:1 (WCAG 1.4.11) on both surfaces.
  const inputStyle = useMemo(() => ({
    ...iosTextStyle('body', t.textPrimary),
    backgroundColor: t.surface, borderWidth: 1, borderColor: t.textTertiary, borderRadius: radius.field,
    borderCurve: 'continuous' as const, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 48,
  }), [t])

  const filteredProvinces = provinceQuery.trim().length > 0
    ? PH_PROVINCES.filter(p => p.toLowerCase().includes(provinceQuery.toLowerCase()))
    : PH_PROVINCES

  const handleSave = useCallback(async () => {
    const checked = checkGwaText(gwaText)
    if (consented && checked.error) {
      setGwaError(checked.error)
      return
    }
    setGwaError(null)
    setSaveError(null)
    setSaving(true)
    try {
      // Without consent only the (non-sensitive) province is written.
      const schoolPatch = schoolChanged ? { school: school.trim(), schoolRegion: canonicalizeRegion(schoolRegion) } : {}
      await updateSettings(db, consented
        ? { incomeBracket: incomePreferNotToSay ? null : incomeBracket, gwa: checked.value, province: province.trim() || null, ...schoolPatch }
        : { province: province.trim() || null, ...schoolPatch })
      void pushUserData(db).catch(() => {})
      goBackOr('/profile')
    } catch (e) {
      console.warn('[scholarship-info] save error:', e)
      setSaveError("Couldn't save. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }, [db, consented, incomeBracket, incomePreferNotToSay, gwaText, province, school, schoolRegion, schoolChanged])

  const optIn = useCallback(async (on: boolean) => {
    if (!on) return
    try {
      await grantSensitiveConsent(db)
      setConsented(true)
    } catch (e) {
      console.warn('[scholarship-info] consent error:', e)
      setSaveError("Couldn't save your choice. Please try again.")
    }
  }, [db])

  // Withdrawn: the details were cleared in the database; clear them on screen too.
  const onWithdrawn = useCallback(() => {
    setConsented(false)
    setIncomeBracket(null)
    setIncomePreferNotToSay(false)
    setGwaText('')
    setGwaError(null)
  }, [])

  const gwaWarning = checkGwaText(gwaText).warning
  const hasStoredSensitive = incomeBracket !== null || incomePreferNotToSay || gwaText.trim() !== ''

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <DetailTopBar fallbackHref="/profile" />

      <KeyboardScroll
        contentContainerStyle={{ paddingHorizontal: pagePadding(bp), paddingBottom: spacing.xxxl }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        <View testID="scholarship-form" style={[{ gap: spacing.md, width: '100%' }, column]}>
        <PageTitle
          title="Scholarship profile"
          lead="These details power scholarship matching and put nearby universities first. All fields are optional, and the more you add, the better your matches."
        />

        {!loaded ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton accessible label="Loading your scholarship profile" height={120} />
            <Skeleton height={96} />
          </View>
        ) : loadFailed ? (
          <ErrorState
            title="Couldn't load your scholarship profile"
            onRetry={() => { setLoaded(false); setLoadKey(k => k + 1) }}
          />
        ) : (
          <>
            {/* School: its region orders universities and scholarships nearby first. */}
            <Card>
              <Text {...heading(2)} style={labelStyle} maxFontSizeMultiplier={2}>School</Text>
              <Text style={hintStyle} maxFontSizeMultiplier={2}>Where you study now</Text>
              <SchoolPicker
                value={school}
                onChange={v => { setSchool(v); setSchoolRegion(''); setSchoolChanged(true) }}
                onSelectMeta={m => { setSchoolRegion(m.region ?? ''); setSchoolChanged(true) }}
              />
            </Card>

            {/* Target courses: the card saves itself as courses are picked. */}
            <TargetCoursesCard />

            {consented ? (
            <>
            {/* Income bracket */}
            <Card>
              <Text {...heading(2)} style={labelStyle} maxFontSizeMultiplier={2}>Household income bracket</Text>
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Household income bracket"
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
              >
                {INCOME_OPTIONS.map(opt => {
                  const isPreferNotToSay = opt.value === null
                  const active = isPreferNotToSay
                    ? incomePreferNotToSay
                    : (!incomePreferNotToSay && incomeBracket === opt.value)
                  return (
                    <FilterChip
                      key={opt.label}
                      label={opt.label}
                      selected={active}
                      onPress={() => {
                        if (isPreferNotToSay) { setIncomePreferNotToSay(true); setIncomeBracket(null) }
                        else { setIncomePreferNotToSay(false); setIncomeBracket(prev => prev === opt.value ? null : opt.value) }
                      }}
                    />
                  )
                })}
              </View>
            </Card>

            {/* GWA */}
            <Card>
              <Text style={labelStyle} maxFontSizeMultiplier={2}>GWA (General Weighted Average)</Text>
              <Text style={hintStyle} maxFontSizeMultiplier={2}>Your latest general weighted average (percentage)</Text>
              <TextInput
                accessibilityLabel="GWA (General Weighted Average)"
                accessibilityHint="Your latest general weighted average, as a percentage"
                style={[inputStyle, gwaError ? { borderColor: t.dangerBorder } : null]}
                placeholder="e.g. 90.5"
                placeholderTextColor={t.textTertiary}
                value={gwaText}
                onChangeText={text => { setGwaText(text); setGwaError(null) }}
                keyboardType="decimal-pad"
                returnKeyType="done"
              />
              {gwaError ? (
                <Text accessibilityRole="alert" style={[iosTextStyle('footnote', t.danger), { marginTop: spacing.xs }]} maxFontSizeMultiplier={2}>
                  {gwaError}
                </Text>
              ) : gwaWarning ? (
                <Text style={[iosTextStyle('footnote', t.warningStrong), { marginTop: spacing.xs }]} maxFontSizeMultiplier={2}>
                  {gwaWarning}
                </Text>
              ) : null}
            </Card>
            </>
            ) : (
              <SensitiveConsentToggle value={false} onChange={v => void optIn(v)} />
            )}

            {/* Province */}
            <Card>
              <Text style={labelStyle} maxFontSizeMultiplier={2}>Province</Text>
              <TextInput
                accessibilityLabel="Province"
                accessibilityHint="Type to filter the list below"
                style={[inputStyle, { marginBottom: spacing.xs }]}
                placeholder="Search province..."
                placeholderTextColor={t.textTertiary}
                value={provinceQuery}
                onChangeText={setProvinceQuery}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="words"
              />
              {province.trim() ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
                  <View
                    style={{
                      backgroundColor: t.accentSurface, borderWidth: 1, borderColor: t.accentBorder, borderRadius: radius.chip,
                      paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
                    }}
                  >
                    <Text style={{ ...iosTextStyle('footnote', t.accentText), fontWeight: '600' as const }} maxFontSizeMultiplier={2}>{province}</Text>
                  </View>
                  <PressableScale
                    onPress={() => { setProvince(''); setProvinceQuery('') }}
                    accessibilityRole="button"
                    accessibilityLabel="Clear province"
                    style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: spacing.sm }}
                  >
                    <Text style={{ ...iosTextStyle('footnote', t.accentText), fontWeight: '600' as const }} maxFontSizeMultiplier={2}>Clear</Text>
                  </PressableScale>
                </View>
              ) : null}
              <View accessibilityRole="radiogroup" accessibilityLabel="Province" style={{ maxHeight: 220, borderWidth: 1, borderColor: t.border, borderRadius: radius.button, borderCurve: 'continuous', overflow: 'hidden' }}>
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                  {filteredProvinces.map(p => {
                    const selected = province === p
                    return (
                      <PressableScale
                        key={p}
                        onPress={() => { setProvince(p); setProvinceQuery(p) }}
                        accessibilityRole="radio"
                        aria-checked={selected}
                        style={({ pressed }) => ({
                          paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 44, justifyContent: 'center',
                          backgroundColor: selected ? t.accentSurface : pressed ? t.surface2 : 'transparent',
                          borderBottomWidth: 1, borderBottomColor: t.divider,
                        })}
                      >
                        <Text style={[iosTextStyle('footnote', selected ? t.accentText : t.textPrimary), selected ? { fontWeight: '600' as const } : null]} maxFontSizeMultiplier={2}>
                          {p}
                        </Text>
                      </PressableScale>
                    )
                  })}
                </ScrollView>
              </View>
            </Card>

            {saveError ? (
              <Text accessibilityRole="alert" style={iosTextStyle('footnote', t.dangerStrong)} maxFontSizeMultiplier={2}>{saveError}</Text>
            ) : null}
            <View style={{ marginTop: spacing.sm }}>
              <Button label="Save" accessibilityLabel="Save" size="lg" onPress={() => void handleSave()} fullWidth={bp === 'compact'} loading={saving} disabled={!loaded} />
            </View>
            {consented || hasStoredSensitive ? (
              <View style={{ marginTop: spacing.lg }}>
                <WithdrawSensitiveButton onWithdrawn={onWithdrawn} />
              </View>
            ) : null}
          </>
        )}
        </View>
      </KeyboardScroll>
    </SafeAreaView>
  )
}

export default function ScholarshipInfoScreen() {
  return <AfterStart><ScholarshipInfo /></AfterStart>
}

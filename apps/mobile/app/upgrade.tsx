import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Platform } from 'react-native'
import { router, useLocalSearchParams, Redirect, type Href } from 'expo-router'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { CheckCircle1Outlined, Crown3Outlined, FileQuestionOutlined, Pencil1Outlined } from '@lineiconshq/free-icons'
import { Screen } from '../components/ui/Screen'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/Pressable'
import { Text } from '../components/ui/Text'
import { DetailTopBar } from '../components/explore/DetailTopBar'
import { decorative, focusRing, heading } from '../components/ui/a11y'
import { useTheme } from '../theme/ThemeContext'
import { spacing, radius, weight, layout, type Theme } from '../theme/tokens'
import { DEFAULT_PLAN_ID, PLANS, type PlanId } from '@iskotify/utils/plans'
import { PlanPicker } from '../components/premium/PlanPicker'
import { usePremium } from '../hooks/usePremium'
import { INITIAL_PRICES, PURCHASE_CHANNEL, getPlanPrices, storeAvailable } from '../services/premium'
import { buyFullAccess, restoreFullAccessForUser, confirmPurchase, pollPremium } from '../services/premiumState'
import { supabase } from '../services/supabase'
import { callMockPayment } from '../services/entitlements'
import { isPaywallPreview, setPaywallPreview } from '../utils/paywallPreview'
import { capture } from '../lib/analytics'
import { FREE_DAILY_PRACTICE_QUESTIONS, FREE_FULL_MOCKS_PER_EXAM, formatAccessDate } from '../utils/premiumLimits'

// Iskotify Full Access (P3): a plan of 4, 8 or 12 months, paid once, no ads, no
// renewal by itself. Buying while access is running adds the months to its end.
// Android buys through Google Play (RevenueCat); web buys through PayMongo
// (GCash, Maya or card). Either unlocks both. Access is granted only when the
// server entitlement row says so, so after paying this screen waits for it
// ("Confirming your purchase"). The Android build never mentions the web
// purchase or its price (Play payments policy). A build that can't sell
// (iOS for now, or no store key) shows no purchase at all.
//
// Layout (paywall research, 2026-10-28): one outcome headline, the two things
// Full Access changes with the free limit beside each, then one card holding
// the plans, the price, the single primary action, restore and the small print. No
// urgency, no anchoring against invented prices, no new motion: state changes
// are announced, not animated.

type Phase =
  | 'idle'        // ready to buy
  | 'working'     // store sheet / checkout request in flight
  | 'confirming'  // paid; waiting for the server to record it
  | 'pending'     // still not recorded after ~30 s
  | 'success'
  | 'cancelled'   // web: back from PayMongo without paying
  | { t: 'error'; message: string; retry: 'buy' | 'restore' } // what to show and what Try again repeats
  | 'not_found'   // restore found nothing

type Icon = typeof CheckCircle1Outlined

// Explanations (the main one and the per-option ones) are free for everyone,
// so Full Access is exactly these two lines.
const INCLUDED: { icon: Icon; title: string; free: string }[] = [
  { icon: Pencil1Outlined, title: 'Unlimited practice questions, every day', free: `Free: ${FREE_DAILY_PRACTICE_QUESTIONS} a day` },
  { icon: FileQuestionOutlined, title: 'Unlimited full mock exams', free: `Free: ${FREE_FULL_MOCKS_PER_EXAM} per exam` },
]

const STILL_FREE =
  `Still free for everyone: the diagnostic, flashcards, Study Sprint, notes, scholarships, the estimator, every explanation, one full mock per exam and ${FREE_DAILY_PRACTICE_QUESTIONS} practice questions a day.`

const signInHref = (Platform.OS === 'web' ? '/auth/sign-in' : '/landing') as Href

/** The maroon lead card: the page's one h1 and the outcome. White on maroon is 10.95:1. */
function Hero({ t }: { t: Theme }) {
  return (
    <View
      style={{
        backgroundColor: t.accent, borderRadius: radius.sheet, borderCurve: 'continuous', overflow: 'hidden',
        padding: spacing.xxl, paddingTop: spacing.xxxl, gap: spacing.lg, marginBottom: spacing.xxl,
      }}
    >
      {/* Two soft discs for depth; static, decorative. */}
      <View
        {...decorative}
        style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -70, top: -90, backgroundColor: t.textInverse, opacity: 0.07 }}
      />
      <View
        {...decorative}
        style={{ position: 'absolute', width: 140, height: 140, borderRadius: 70, right: 40, bottom: -80, backgroundColor: t.textInverse, opacity: 0.05 }}
      />
      <View
        {...decorative}
        style={{
          width: 48, height: 48, borderRadius: radius.button, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
          backgroundColor: t.scrimControl,
        }}
      >
        <Lineicons icon={Crown3Outlined} size={26} color={t.textInverse} />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text role="largeTitle" color={t.textInverse} {...heading(1)} maxFontSizeMultiplier={1.5}>
          Iskotify Full Access
        </Text>
        <Text role="body" color={t.textInverse} style={{ opacity: 0.88 }} maxFontSizeMultiplier={2}>
          Practise without limits. Pay once for the months you choose. No ads.
        </Text>
      </View>
    </View>
  )
}

/** One thing Full Access changes, with today's free limit beside it. */
function Benefit({ t, icon, title, free }: { t: Theme; icon: Icon; title: string; free: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.rowMinHeight }}>
      <View
        {...decorative}
        style={{
          width: 40, height: 40, borderRadius: radius.button, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
          backgroundColor: t.accentSurface,
        }}
      >
        <Lineicons icon={icon} size={20} color={t.accentText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text role="headline">{title}</Text>
        <Text role="footnote" color={t.textSecondary}>{free}</Text>
      </View>
    </View>
  )
}

export default function UpgradeScreen() {
  const { status: returnStatus, from, preview, until } = useLocalSearchParams<{ status?: string; from?: string; preview?: string; until?: string }>()
  const { enabled, isPremium, expiresAt } = usePremium()
  const { theme: t } = useTheme()
  const play = PURCHASE_CHANNEL === 'play'
  const canBuy = storeAvailable()

  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [plan, setPlan] = useState<PlanId>(DEFAULT_PLAN_ID)
  const [prices, setPrices] = useState(INITIAL_PRICES)
  const [phase, setPhase] = useState<Phase>(returnStatus === 'cancelled' ? 'cancelled' : 'idle')
  // The end date the payment adds to: access that was already there confirms nothing.
  const beyond = useRef(Number(until) || null)
  const viewed = useRef(false)
  // One purchase / restore at a time: a double tap lands before the button re-renders as busy.
  const inFlight = useRef(false)
  // Aborted on unmount: the confirmation polling stops and no state is set afterwards.
  const life = useRef(new AbortController())
  useEffect(() => {
    if (life.current.signal.aborted) life.current = new AbortController() // remounted (Strict Mode)
    const ctrl = life.current
    return () => ctrl.abort()
  }, [])
  const signal = () => life.current.signal
  const gone = () => life.current.signal.aborted

  // Staff: /upgrade?preview=on|off shows the paywall in this browser only. The paywall
  // state is read at startup, so reload without the query.
  const switching = Platform.OS === 'web' && (preview === 'on' || preview === 'off')
  useEffect(() => {
    if (!switching) return
    setPaywallPreview(preview === 'on')
    window.location.replace(preview === 'on' ? '/upgrade' : '/profile')
  }, [switching, preview])

  // Web: the browser's Back button from the checkout page restores this page as it
  // was left, with the button still busy.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.addEventListener) return
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setPhase(p => (p === 'working' ? 'idle' : p)) }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let live = true
    void supabase.auth.getSession()
      .then(({ data }) => { if (live) setSignedIn(!!data.session) })
      .catch(() => { if (live) setSignedIn(false) })
    void getPlanPrices().then(p => { if (live) setPrices(p) }).catch(() => undefined)
    return () => { live = false }
  }, [enabled])

  useEffect(() => {
    if (!enabled || viewed.current) return
    viewed.current = true
    capture('paywall_viewed', { source: typeof from === 'string' && from ? from : 'direct', channel: PURCHASE_CHANNEL })
  }, [enabled, from])

  /** Wait for the server to record the purchase (it can lag the payment by a few seconds). */
  const confirm = useCallback(async (wait: () => Promise<boolean>) => {
    setPhase('confirming')
    const ok = await wait()
    if (life.current.signal.aborted) return // the screen closed: no state updates
    if (ok) {
      setPhase('success')
      capture('purchase_completed', { channel: PURCHASE_CHANNEL })
    } else {
      setPhase('pending')
    }
  }, [])

  // Web: PayMongo sent the student back here after paying.
  const returned = useRef(false)
  useEffect(() => {
    if (!enabled || returnStatus !== 'success' || returned.current) return
    returned.current = true
    void confirm(() => pollPremium({ signal: life.current.signal, beyond: beyond.current }))
  }, [enabled, returnStatus, confirm])

  /** Runs one purchase / restore / re-check; a second tap while one runs is ignored. */
  async function once(run: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    try { await run() } finally { inFlight.current = false }
  }

  const buy = () => once(async () => {
    setPhase('working')
    beyond.current = isPremium ? expiresAt : null
    capture('purchase_started', { channel: PURCHASE_CHANNEL, plan, source: typeof from === 'string' && from ? from : 'direct' })
    const res = await buyFullAccess(plan)
    if (gone()) return
    switch (res.status) {
      case 'success': await confirm(async () => (await confirmPurchase({ signal: signal(), beyond: beyond.current })) === 'confirmed'); return
      case 'redirecting': return // the browser is leaving for the checkout page
      case 'already_premium': await confirm(() => pollPremium({ signal: signal() })); return
      case 'cancelled': setPhase('idle'); return
      case 'signed_out': setSignedIn(false); setPhase('idle'); return
      case 'error': setPhase({ t: 'error', message: res.message, retry: 'buy' }); return
      default: setPhase('idle')
    }
  })

  const restore = () => once(async () => {
    setPhase('working')
    const res = await restoreFullAccessForUser()
    if (gone()) return
    if (res.status === 'success') { await confirm(async () => (await confirmPurchase({ signal: signal() })) === 'confirmed'); return }
    if (res.status === 'signed_out') { setSignedIn(false); setPhase('idle'); return }
    if (res.status === 'error') { setPhase({ t: 'error', message: res.message, retry: 'restore' }); return }
    // Nothing in the store: the account may still hold Full Access on the server.
    setPhase('working')
    const found = await pollPremium({ signal: signal() })
    if (gone()) return
    setPhase(found ? 'success' : 'not_found')
  })

  const checkAgain = () => once(() => confirm(() => pollPremium({ signal: signal(), beyond: beyond.current })))

  const removeTestPurchase = () => once(async () => {
    await callMockPayment({ action: 'reset' })
    window.location.replace('/upgrade')
  })

  if (switching) return null
  if (!enabled) return <Redirect href="/profile" />

  const failed = typeof phase === 'object' ? phase : null
  const busy = phase === 'working' || phase === 'confirming'
  const owned = isPremium || phase === 'success'
  const endDate = expiresAt === null ? null : formatAccessDate(expiresAt)
  // Running access with an end date can be extended; not right after paying, or where nothing is sold.
  const extending = isPremium && endDate !== null && phase !== 'success' && canBuy

  const statusMessage =
    phase === 'confirming' ? 'Confirming your purchase. This takes a few seconds.'
    : phase === 'pending' ? returnStatus === 'success' && !play
      ? "We haven't received your payment confirmation yet. It may take a minute. You can check again, or come back later."
      : "Your payment went through. Confirming it may take a minute. You can check again, or come back later."
    : phase === 'cancelled' ? 'Payment cancelled. Nothing was charged.'
    : phase === 'not_found' ? (play
        ? "We couldn't find a Full Access purchase on this Google account."
        : "We couldn't find Full Access on this account yet.")
    : null

  const planLabel = PLANS.find(p => p.id === plan)!.label
  const price = prices[plan]?.price
  const priceText = price ? `${price} for ${planLabel}` : `${planLabel}. Google Play shows the price.`
  // One primary action per screen: while access is running it is Start practising.
  const actionVariant = extending ? 'secondary' : 'primary'

  const card = {
    backgroundColor: t.surface, borderRadius: radius.card, borderCurve: 'continuous' as const,
    borderWidth: 1, borderColor: t.border, padding: spacing.xl,
  }

  return (
    <Screen header={<DetailTopBar bare fallbackHref="/profile" />}>
      <Hero t={t} />

      <View style={{ gap: spacing.xxl }}>
        {!play && isPaywallPreview() ? (
          <View style={[card, { gap: spacing.md }]}>
            <Text role="footnote" color={t.textSecondary}>
              Test mode: the free limits apply in this browser only.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Button label="Turn off test mode" variant="secondary" onPress={() => { setPaywallPreview(false); window.location.replace('/profile') }} />
              {owned ? <Button label="Remove test purchase" variant="ghost" onPress={() => void removeTestPurchase()} /> : null}
            </View>
          </View>
        ) : null}

        {owned ? (
          <View
            style={{
              flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: t.successSurface,
              borderWidth: 1, borderColor: t.successBorder, borderRadius: radius.card, borderCurve: 'continuous', padding: spacing.lg,
            }}
          >
            <View {...decorative}>
              <Lineicons icon={CheckCircle1Outlined} size={24} color={t.successStrong} />
            </View>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text role="headline" {...heading(2)}>
                {isPremium && endDate ? `You have Full Access until ${endDate}` : 'You have Full Access'}
              </Text>
              <Text role="footnote" color={t.textSecondary}>
                Unlimited practice and full mocks are on, on every device you sign in to.
              </Text>
            </View>
          </View>
        ) : null}

        <View style={{ gap: spacing.lg }}>
          <Text role="title3" {...heading(2)} maxFontSizeMultiplier={1.6}>What you get</Text>
          <View style={[card, { gap: spacing.lg, paddingVertical: spacing.lg }]}>
            {INCLUDED.map(item => (
              <Benefit key={item.title} t={t} icon={item.icon} title={item.title} free={item.free} />
            ))}
          </View>
          <Text role="footnote" color={t.textSecondary}>{STILL_FREE}</Text>
        </View>

        {statusMessage ? (
          <Text role="body" accessibilityLiveRegion="polite" aria-live="polite">
            {statusMessage}
          </Text>
        ) : null}
        {failed?.message ? (
          <Text role="body" color={t.danger} accessibilityRole="alert">{failed.message}</Text>
        ) : null}

        {owned ? (
          <Button label="Start practising" size="lg" fullWidth onPress={() => router.replace('/(tabs)/practice' as Href)} />
        ) : null}
        {!owned || extending ? (
          <View style={[card, { gap: spacing.lg, borderColor: t.accentBorder }]}>
            <View style={{ gap: spacing.xs }}>
              <Text role="title3" {...heading(2)} maxFontSizeMultiplier={1.6}>
                {extending ? 'Add more time' : 'Choose a plan'}
              </Text>
              {extending ? (
                <Text role="body">{`The months are added after ${endDate}.`}</Text>
              ) : endDate ? (
                <Text role="body">{`Your Full Access ended on ${endDate}. Choose a plan to turn it back on.`}</Text>
              ) : null}
            </View>

            {canBuy && phase !== 'pending' ? (
              <>
                <PlanPicker selected={plan} onSelect={setPlan} prices={prices} disabled={busy} />
                <View style={{ gap: spacing.xs }}>
                  <Text role="title2" maxFontSizeMultiplier={1.6}>{priceText}</Text>
                  <Text role="footnote" color={t.textSecondary}>
                    You pay once for these months. It doesn't renew by itself.
                  </Text>
                </View>
              </>
            ) : null}

            {signedIn === null ? null : signedIn === false ? (
              <View style={{ gap: spacing.sm }}>
                <Text role="body">
                  Sign in first. Full Access belongs to your account, so it works on every device you sign in to.
                </Text>
                <Button label="Sign in to continue" size="lg" fullWidth onPress={() => router.push(signInHref)} />
              </View>
            ) : !canBuy ? (
              <Text role="body">Not available on this device yet.</Text>
            ) : phase === 'pending' ? (
              <Button label="Check again" variant={actionVariant} size="lg" fullWidth onPress={() => void checkAgain()} />
            ) : failed ? (
              <Button
                label="Try again"
                variant={actionVariant}
                size="lg"
                fullWidth
                loading={busy}
                onPress={() => void (failed.retry === 'restore' ? restore() : buy())}
              />
            ) : (
              <Button
                label={play ? 'Buy through Google Play' : 'Pay with GCash, Maya or card'}
                variant={actionVariant}
                size="lg"
                fullWidth
                loading={busy}
                onPress={() => void buy()}
              />
            )}

            {play && signedIn && canBuy && !extending ? (
              <Button
                label="Restore purchases"
                variant="ghost"
                fullWidth
                disabled={busy}
                onPress={() => void restore()}
                accessibilityHint="Finds a Full Access purchase you already made with this Google account"
              />
            ) : null}

            <View style={{ gap: spacing.xs, borderTopWidth: 1, borderTopColor: t.divider, paddingTop: spacing.md }}>
              <Text role="footnote" color={t.textSecondary}>
                Under 18? Ask your parent or guardian before you buy.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs }}>
                <Text role="footnote" color={t.textSecondary}>By buying you agree to the</Text>
                <PressableScale
                  accessibilityRole="link"
                  accessibilityLabel="Terms of Service"
                  onPress={() => router.push('/terms')}
                  style={({ focused }) => [{ minHeight: 44, justifyContent: 'center' }, focusRing(t.focusRing, focused)]}
                >
                  <Text role="footnote" color={t.accentText} style={[weight('600'), { textDecorationLine: 'underline' }]}>
                    Terms of Service
                  </Text>
                </PressableScale>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
  )
}

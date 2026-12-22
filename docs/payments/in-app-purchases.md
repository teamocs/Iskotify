# Iskotify Full Access — in-app purchases

Status (2026-10-01): **built, merged, switched off.** Nothing is sold until the
switches in [Going live](#3-going-live) are turned on.

- Server: PR #73 (migration 067, checkout, webhooks). Database part is live in prod.
- App: PR #74 (paywall, limits, upgrade screen, Terms/Privacy text).
- Needs a new Android build (app version **1.9.0**) because it adds a native module.
- Plans (2026-12): migration 081 and the plan catalogue replaced the single one-time price.
  **081 must be applied before the code that uses it is deployed.**

---

## 1. What is sold

One product, **Iskotify Full Access**, in three lengths. Every plan unlocks the same
things, on Android and web, on the same account. No ads.

| Plan id | Length | Web price | Per month | Play product (proposed) |
|---|---|---|---|---|
| `4m` | 4 months | ₱450 | ₱112.50 | `iskotify_full_access:prepaid-4m` |
| `8m` | 8 months | ₱699 | ₱87.38 | `iskotify_full_access:prepaid-8m` |
| `12m` | 12 months | ₱998 | ₱83.17 | `iskotify_full_access:prepaid-12m` |

The catalogue is `packages/utils/src/plans.ts`: the server charges from it and the app
shows it. No other file states a price or a length.

A plan is **prepaid**: paid once, access ends on a date, nothing renews by itself.

- Buying while access is running **adds** the months to its end date.
- Buying after it ended starts from the payment.
- Months are calendar months in Philippine time (31 October + 4 months = 28 February).
- Access with no end date (grandfather, admin, anything granted before 081) stays that way:
  no purchase, refund or expiry shortens it, and the web checkout refuses to sell to it.

| Free | Full Access (paid) |
|---|---|
| Diagnostic test | Unlimited practice questions |
| Explore, schools, scholarships | Unlimited full mock exams |
| Notes, estimator, flashcards | |
| Sprint mode (short timed mock) | |
| 1 full mock exam per entrance exam | |
| 30 practice questions per day (Manila time) | |
| Every explanation: the main one and why each wrong choice is wrong | |

Change the limits in `apps/mobile/utils/premiumLimits.ts`:

```ts
export const FREE_DAILY_PRACTICE_QUESTIONS = 30
export const FREE_FULL_MOCKS_PER_EXAM = 1
```

Never gated: the diagnostic, onboarding, Sprint, resuming a run already started (also
after Full Access has ended).
Flashcard quizzes are free. Explanations are free for everyone, including the
per-option "why the others are wrong" ones (decision 2026-10; they may return to
the paid list once at least 90% of questions have checked per-option explanations).

---

## 2. How it works

```
 ANDROID                                   WEB (app.iskotify.ph)
 /upgrade → Google Play purchase           /upgrade → POST /api/payments/checkout {plan}
   (RevenueCat SDK)                           → PayMongo checkout page
        │                                       (GCash, Maya, card, QR Ph)
        ▼                                            │
 RevenueCat ──webhook──► /api/payments/      PayMongo ──webhook──► /api/payments/
                         revenuecat/webhook                       paymongo/webhook
                               │                                        │
                               └──────────►  public.entitlements  ◄─────┘
                                             (premium, expires_at)       │
                                                   ▲                     └─► also grants the
                                                   │                         RevenueCat "premium"
                              app reads its own row (both platforms)         entitlement
```

**One rule above all:** the app decides access **only** from the
`public.entitlements` row of the signed-in user. RevenueCat is used only to buy
and restore on Android, never to decide access (anyone can claim any RevenueCat
user id from a device).

- A purchase needs a signed-in account (so it works on every device).
- RevenueCat's user id = the Supabase user id.
- Access is on when `premium and revoked_at is null and (expires_at is null or expires_at > now())`.
  Nothing flips `premium` at the end date, so **every reader must check `expires_at`**
  (`entitlementActive` in `packages/utils/src/plans.ts`).
- Online, the app judges the end date by the server's clock (`server_now()`).
- The app caches the last known state and the end date on the phone, tied to the user id, so
  access works offline until the end date and never carries over to another account. The cache
  also keeps the latest time the phone has reached, so setting the clock back after the end
  does not bring access back. Known limit: a phone kept offline with its clock set back
  *before* the end date keeps access until it is online again.
- After buying, the app shows "Confirming your purchase" and checks the
  entitlement row for about 30 seconds (webhooks can lag). When time is being added, it
  waits for a later end date, not just for access.

### Grant and revoke rules (enforced in SQL, atomic)

Each purchase is one row in `public.entitlement_purchases`, keyed by the provider's own id
(PayMongo checkout session, Play order). `entitlements.expires_at` is always **recomputed**
from those rows, never added to in place, so the order and number of events do not matter.

| Event | Result |
|---|---|
| Web (PayMongo) payment | the plan's months, from the payment or from the current end date |
| Google Play purchase, top-up, renewal or extension | until the store's end date; added to any web time |
| Web refund (staff, see below) | that purchase counts for nothing; the others keep their full length |
| Play refund | the same, for that order only |
| Play expiry | that order stops then; other purchases stay |
| Play purchase moved to another account (TRANSFER) | it moves with its end date; a purchase we never recorded is logged for review |
| Any of these while the account has no end date | recorded, access unchanged |
| Same event delivered twice | counts once (purchase id, and `payment_events.processed_at`) |
| Refund or expiry before its own purchase event | remembered; the late purchase does not grant |
| Play purchase with no end date and an unknown product | recorded for manual review, never granted |

A web payment is granted only if its plan id is ours and the amount is exactly that
plan's price in centavos, PHP, live mode matches the secret key (`sk_live_` ⇒ live), and the reference starts with `ISK-`.
Anything else is recorded and logged for manual review, never granted.

---

## 3. Going live

Do these in order. Webhooks reject everything until their secrets are set.

The admin app (webhooks, checkout) lives at **`https://iskotify.ph`** (custom domain;
`iskotify.vercel.app` still works as an alias, `www.iskotify.ph` does not resolve).
The student web app is `https://app.iskotify.ph`.

### A. Google Play Console
1. Payments profile set up (Philippines). Merchant account active.
2. Create one **subscription** `iskotify_full_access` with three **prepaid** base plans:
   `prepaid-4m` (4 months), `prepaid-8m` (8 months), `prepaid-12m` (1 year), and set their
   prices. Prepaid base plans never renew by themselves; a student tops up and Play extends
   the end date. (A one-time product has no end date, so RevenueCat would treat it as forever.)
   Allowed lengths: https://support.google.com/googleplay/android-developer/answer/140504
   If you use other ids, change `playProductId` in `packages/utils/src/plans.ts` to match.
3. Add license testers (for sandbox testing).

### B. RevenueCat
1. Create a project and an Android app (package `app.iskotify.mobile`), connect
   the Play service account credentials.
2. Create entitlement **`premium`** and attach the three Play products.
   https://www.revenuecat.com/docs/subscription-guidance/google-prepaid-plans
3. Create an offering (the "current" offering) with one package per product. The app finds
   each plan by its product id; a plan without a package shows no price and cannot be bought.
4. **Project settings → Restore behavior → "Keep with original App User ID".**
5. Integrations → Webhooks:
   - URL: `https://iskotify.ph/api/payments/revenuecat/webhook`
   - Authorization header: a long random string → also set as `REVENUECAT_WEBHOOK_AUTH`.
   - Environment: Production (sandbox events are ignored unless `REVENUECAT_ALLOW_SANDBOX=true`).
6. Copy the **secret API key** (server) and the **Android public SDK key** (`goog_…`, app).

### C. PayMongo
1. Complete business verification (KYC) and activate live mode.
2. Developers → Webhooks → add:
   - URL: `https://iskotify.ph/api/payments/paymongo/webhook`
   - Event: `checkout_session.payment.paid`
   - Copy the webhook secret → `PAYMONGO_WEBHOOK_SECRET`.
3. Copy the secret key (`sk_live_…`) → `PAYMONGO_SECRET_KEY`.
   Test and live webhooks have different secrets; use the live ones in production.

### D. Admin app env (Vercel → admin project → Environment Variables, Production)

| Variable | Value |
|---|---|
| `PAYMENTS_ENABLED` | `true` (turns on web checkout) |
| `PAYMONGO_SECRET_KEY` | `sk_live_…` |
| `PAYMONGO_WEBHOOK_SECRET` | from the PayMongo webhook |
| `REVENUECAT_SECRET_API_KEY` | RevenueCat secret key |
| `REVENUECAT_WEBHOOK_AUTH` | the Authorization string you set in RevenueCat |
| `REVENUECAT_ALLOW_SANDBOX` | leave unset in production (`true` only while testing) |
| `WEB_APP_URL` | `https://app.iskotify.ph` (PayMongo returns here) |

All are server-only. Never put them in the app or in Git.

### E. App env (EAS production env **and** Vercel web-app env)

| Variable | Value |
|---|---|
| `EXPO_PUBLIC_PAYWALL_ENABLED` | `1` (limits + upgrade screen on) |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | `goog_…` public SDK key (Android build only) |

Then build Android (production profile builds an `.aab`) and upload to
the Play testing track. Old OTA updates cannot reach the new build (runtime
version follows the app version), and the new code cannot reach old builds.

### F. Test before opening to everyone

**Mock payments (no gateway needed).** While `PAYMENTS_ENABLED` is not `true`, an account with
`profiles.role = 'admin'` gets a test checkout page instead of a gateway. On the web app, sign in as
that account and open `/upgrade?preview=on`: the limits apply in that browser only. It works for
each plan, and a second purchase adds its months. Pay, cancel or
return unconfirmed on the test page; "Remove test purchase" undoes it. Test events are
`payment_events.provider = 'mock'`. `/upgrade?preview=off` ends it. Students keep getting 503.

1. Sandbox Play purchase with a license tester (temporarily `REVENUECAT_ALLOW_SANDBOX=true`):
   buy → "Confirming" → Full Access until the store's date. Check the rows:
   `select * from public.entitlements where user_id = '<uid>';` and the same on
   `entitlement_purchases`. Then buy again (top-up, and a different length) and check the
   end date moved by that length.
2. Restore purchases on a reinstall → still active.
3. Refund the test purchase in Play Console → row becomes `premium = false`.
4. Web: PayMongo **test** keys on a preview deployment, pay with a test card/GCash
   test → active on web, then sign in on Android → active there too.
5. Sign in with a second account on the same phone → no Full Access.
6. Turn `REVENUECAT_ALLOW_SANDBOX` back off.

---

## 4. Everyday operations

Run these in the Supabase SQL editor (service role).

**Does this student have Full Access, and until when?**
```sql
select e.*, (e.premium and e.revoked_at is null and (e.expires_at is null or e.expires_at > now())) as active
from public.entitlements e
join auth.users u on u.id = e.user_id
where lower(u.email) = lower('student@example.com');
```

**What did they buy?** `select * from public.entitlement_purchases where user_id = '<user uuid>' order by starts_at;`

**Give someone Full Access with no end date** (support case, promo, early-access thank-you):
```sql
select public.grant_entitlement('<user uuid>', 'admin');        -- or 'grandfather'
```

**Remove a grant with no end date.** The second line gives back any months they paid for:
```sql
update public.entitlements
   set premium = false, revoked_at = now(), updated_at = now()
 where user_id = '<user uuid>' and expires_at is null;
select public.refresh_entitlement('<user uuid>');
```

**Web refund:** refund in the PayMongo dashboard, then take that purchase back (`cs_…` is the
checkout session id, `payload->>'session_id'` in `payment_events`). It returns the new end date:
```sql
select public.end_purchase('paymongo', 'cs_...');
```
The other purchases of that student keep their full length. Also remove the promotional
entitlement in RevenueCat (it does not decide access, but "Restore purchases" would find it).
Our Terms promise refunds where the law gives a right to one; never write "no refunds".

**Play refund:** handled automatically (the RevenueCat webhook takes back that order).

**Payments that need a look** (paid but not granted: wrong amount, mode or unknown user):
```sql
select id, provider, type, amount_centavos, payload, received_at
from public.payment_events
where payload ? 'review_reason' or processed_at is null or user_id is null
order by received_at desc;
```
Check the PayMongo session in their dashboard, then grant it if genuine (plan id, months,
payment time):
```sql
select public.apply_purchase('<user uuid>', 'paymongo', 'cs_...', '12m', 12, '2027-01-10 14:00+08');
```
The server logs these as "manual review" in the Vercel logs.

**Purchase records:** `payment_events` keeps only purchase facts (ids, type,
amount, currency, mode), no names or emails. When a student deletes their
account, their entitlement is deleted and their payment records are unlinked
(kept for tax).

---

## 5. Changing things

| Change | Where |
|---|---|
| Free daily cap / free mocks | `apps/mobile/utils/premiumLimits.ts` (OTA-able) |
| Web price or plan lengths | `packages/utils/src/plans.ts` only. A checkout opened at the old price and paid after the deploy goes to manual review |
| Play price | Play Console (the app shows the store's localized price) |
| Turn web checkout off | `PAYMENTS_ENABLED` unset → checkout returns 503 (webhooks still honour paid payments) |
| Turn the paywall off in the app | `EXPO_PUBLIC_PAYWALL_ENABLED` unset/`0` → no limits, no upgrade UI |
| What Full Access includes | Today: unlimited practice questions + unlimited full mocks. Gates in `app/practice/upcat/[subtest].tsx` (also serves `/practice/mistakes`) and `app/practice/exam/[slug].tsx`; the `INCLUDED` list in `app/upgrade.tsx`; then the Terms section "Free features and Iskotify Full Access". Per-option explanations (`components/practice/ReviewCard.tsx`) are free; re-gate them only once at least 90% of questions have checked ones |

If the price or what's included changes, update `packages/utils/src/termsOfService.ts`
in the same PR.

---

## 6. Rules not to break

- **Google Play:** inside the Android app, never mention, link to, or price the
  web purchase (no GCash/Maya/PayMongo/website wording). Honouring a web purchase
  on Android is allowed; advertising it is not. A test enforces this on `/upgrade`.
- **Apple (future iOS app):** must sell its own in-app purchase too (guideline 3.1.3(b)).
  Today the buy button is hidden on iOS.
- **Minors:** the upgrade screen tells under-18s to ask a parent or guardian first.
- **Consumer law (RA 7394 / RA 11967):** no "no refunds" wording; prepaid, nothing renews by itself.
- **Tax:** PH VAT on digital services; Google's 15% service fee applies to Play sales.
  Confirm VAT handling with a CPA before launch.

---

## 7. File map

**Database** — `supabase/migrations/067_entitlements_and_payments.sql`
- `public.entitlements` (+ `expires_at`, 081) — students can read their own row only; no client writes.
- `public.payment_events` — service role only; idempotency + purchase records.
- `public.entitlement_purchases` (081) — service role only; one row per purchase.
- 081, service role only: `apply_purchase`, `end_purchase`, `transfer_play_purchases` (webhooks), `refresh_entitlement`.
- `public.grant_entitlement(uuid, text)` — staff grant, no end date. `apply_play_event`, `revoke_play_entitlement` — used only by the code before 081.
- `supabase/tests/081_plan_access.test.sql` — behaviour tests; throwaway database only.
- `public.delete_user_data` — deletes entitlements, unlinks payment events.
- Related: 066 stops students editing `profiles.role` (and anything not listed).

**Plans** — `packages/utils/src/plans.ts` (ids, lengths, prices, Play product ids, `entitlementActive`).

**Server** — `apps/admin`
- `app/api/payments/checkout/route.ts` — creates the PayMongo checkout (bearer token, rate-limited).
- `app/api/payments/paymongo/webhook/route.ts` — signature check, plan/amount/mode checks, grant.
- `app/api/payments/revenuecat/webhook/route.ts` — auth check, purchase/refund/expiry/transfer.
- `lib/payments/` — `signature.ts`, `entitlementRules.ts`, `paymongo.ts`, `revenuecat.ts`, `store.ts`.
- `middleware.ts` — exact-match exemptions for the webhook and checkout paths.

**App** — `apps/mobile`
- `utils/premiumLimits.ts` — flag, limits, passage-safe trimming.
- `services/premium.native.ts` (RevenueCat, Android) / `services/premium.ts` (web, PayMongo).
- `services/premiumState.ts`, `premiumCache.ts`, `premiumGate.ts`, `premiumUsage.ts`, `entitlements.ts`.
- `hooks/usePremium.ts` — `{ enabled, isPremium, expiresAt, loading, refresh }`.
- `app/upgrade.tsx` — the upgrade screen; `components/premium/PlanPicker.tsx` — the three plans; `components/premium/UpgradeCard.tsx` — the limit card.
- Profile row "Iskotify Full Access" in `app/(tabs)/profile.tsx`.

---

## 8. Troubleshooting

| Symptom | Check |
|---|---|
| Paid, stuck on "Confirming" | Vercel logs for the webhook route; `payment_events` row exists? webhook secret/auth set? |
| Webhook returns 401 | Wrong `PAYMONGO_WEBHOOK_SECRET` (test vs live) or `REVENUECAT_WEBHOOK_AUTH` mismatch |
| Webhook returns 500 | Missing env var, or `PAYMONGO_SECRET_KEY` not starting with `sk_live_`/`sk_test_` |
| Web checkout says unavailable | `PAYMENTS_ENABLED` is not `true` |
| No buy button on Android | `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` missing in the build, or no current offering in RevenueCat |
| A plan shows no price on Android | Its package is missing from the current offering, or its product id differs from `playProductId` |
| Sandbox purchase not granted | Expected; set `REVENUECAT_ALLOW_SANDBOX=true` while testing |
| Web buyer not unlocked on Android | Android reads the same entitlements row; make sure they signed in with the same account |

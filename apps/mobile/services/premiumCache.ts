import { eq } from 'drizzle-orm'
import type { DrizzleClient } from '../db/client'
import { userSettings } from '../db/schema'
import { scheduleWebPersist } from '../db/webPersist'

/**
 * The last known Full Access state on this device (user_settings.premium_cached),
 * and the account it belongs to (premium_user_id): it only counts for that account, and
 * only until premium_expires_at (null = no end date). premium_checked_at is the latest
 * time this device is known to have reached (the server's when online), so setting the
 * clock back does not bring ended access back.
 * Written directly, NOT through updateSettings: it is a cache of the store /
 * server answer, so it must not mark the backup dirty or travel with it.
 */
export async function readPremiumCache(db: DrizzleClient): Promise<{ premium: boolean; expiresAt: number | null; checkedAt: number; userId: string }> {
  const rows = await db
    .select({ premium: userSettings.premiumCached, checkedAt: userSettings.premiumCheckedAt, userId: userSettings.premiumUserId, expiresAt: userSettings.premiumExpiresAt })
    .from(userSettings).where(eq(userSettings.id, 1)).limit(1)
  const r = rows[0]
  return { premium: !!r?.premium, expiresAt: r?.expiresAt ?? null, checkedAt: r?.checkedAt ?? 0, userId: r?.userId ?? '' }
}

export async function writePremiumCache(
  db: DrizzleClient, premium: boolean, userId: string, checkedAt: number = Date.now(), expiresAt: number | null = null,
): Promise<void> {
  const set = { premiumCached: premium, premiumCheckedAt: checkedAt, premiumUserId: userId, premiumExpiresAt: expiresAt }
  await db.insert(userSettings)
    .values({ id: 1, ...set })
    .onConflictDoUpdate({ target: userSettings.id, set })
  scheduleWebPersist()
}

/** Sign-out / account switch / delete: the next person on this device starts free. */
export async function clearPremiumCache(db: DrizzleClient): Promise<void> {
  await db.update(userSettings).set({ premiumCached: false, premiumCheckedAt: 0, premiumUserId: '', premiumExpiresAt: null }).where(eq(userSettings.id, 1))
  scheduleWebPersist()
}

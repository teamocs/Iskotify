// The Full Access plans: the only place that states their lengths and prices. The admin
// server charges from it and the app shows it. Every plan unlocks the same Full Access;
// each is paid once for a number of calendar months and does not renew by itself.
// No imports, so both apps can load it as '@iskotify/utils/plans'.

export type PlanId = "4m" | "8m" | "12m";

export type Plan = {
  id: PlanId;
  months: number;
  /** The web price. On Android the store's own price is shown and charged. */
  priceCentavos: number;
  label: string;
  /** RevenueCat's id for the Google Play product: '<subscription id>:<prepaid base plan id>'. */
  playProductId: string;
};

export const PLANS: readonly Plan[] = [
  { id: "4m", months: 4, priceCentavos: 45000, label: "4 months", playProductId: "iskotify_full_access:prepaid-4m" },
  { id: "8m", months: 8, priceCentavos: 69900, label: "8 months", playProductId: "iskotify_full_access:prepaid-8m" },
  { id: "12m", months: 12, priceCentavos: 99800, label: "12 months", playProductId: "iskotify_full_access:prepaid-12m" },
];

/** The plan selected when the picker opens. */
export const DEFAULT_PLAN_ID: PlanId = "12m";

/** The plan with this id, or null for anything else (safe on untrusted input). */
export function getPlan(id: unknown): Plan | null {
  return PLANS.find(p => p.id === id) ?? null;
}

export function planForPlayProduct(productId: unknown): Plan | null {
  return PLANS.find(p => p.playProductId === productId) ?? null;
}

/** '₱998', '₱83.17'. */
export function formatPeso(centavos: number): string {
  const [whole, cents] = (Math.round(centavos) / 100).toFixed(2).split(".") as [string, string];
  return `₱${whole.replace(/\B(?=(\d{3})+$)/g, ",")}${cents === "00" ? "" : `.${cents}`}`;
}

export function monthlyCentavos(plan: Pick<Plan, "priceCentavos" | "months">): number {
  return Math.round(plan.priceCentavos / plan.months);
}

/** The entitlements columns that decide access (migrations 067 and 081). */
export type EntitlementRow = { premium: boolean; revoked_at: string | null; expires_at: string | null };

/** Whether an entitlements row gives Full Access at `nowMs`. No end date = no expiry. */
export function entitlementActive(row: EntitlementRow | null | undefined, nowMs: number): boolean {
  if (!row?.premium || row.revoked_at) return false;
  return !row.expires_at || Date.parse(row.expires_at) > nowMs;
}

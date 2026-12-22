import { describe, it, expect } from "vitest";
import { PLANS, DEFAULT_PLAN_ID, getPlan, planForPlayProduct, formatPeso, monthlyCentavos, entitlementActive } from "../plans";

describe("plan catalogue", () => {
  it("sells three lengths of the same Full Access at the owner's prices", () => {
    expect(PLANS.map(p => [p.id, p.months, p.priceCentavos, p.label])).toEqual([
      ["4m", 4, 45000, "4 months"],
      ["8m", 8, 69900, "8 months"],
      ["12m", 12, 99800, "12 months"],
    ]);
    expect(getPlan(DEFAULT_PLAN_ID)?.months).toBe(12);
  });

  it("knows only its own ids, whatever is passed", () => {
    for (const plan of PLANS) expect(getPlan(plan.id)).toBe(plan);
    for (const bad of ["", "1m", "12M", "constructor", "__proto__", null, undefined, 12, {}, ["12m"]]) {
      expect(getPlan(bad), String(bad)).toBeNull();
    }
  });

  it("maps a store product back to its plan", () => {
    expect(new Set(PLANS.map(p => p.playProductId)).size).toBe(3);
    for (const plan of PLANS) expect(planForPlayProduct(plan.playProductId)).toBe(plan);
    for (const bad of ["iskotify_full_access", "", null, undefined, 4]) expect(planForPlayProduct(bad)).toBeNull();
  });
});

describe("prices as text", () => {
  it("shows whole pesos without decimals", () => {
    expect(PLANS.map(p => formatPeso(p.priceCentavos))).toEqual(["₱450", "₱699", "₱998"]);
    expect(formatPeso(123456)).toBe("₱1,234.56");
  });
  it("works out the price per month, to the centavo", () => {
    expect(PLANS.map(p => formatPeso(monthlyCentavos(p)))).toEqual(["₱112.50", "₱87.38", "₱83.17"]);
  });
});

describe("entitlementActive", () => {
  const now = Date.parse("2027-01-10T00:00:00Z");
  const row = (over = {}) => ({ premium: true, revoked_at: null, expires_at: null, ...over });
  it("no end date: on while granted", () => {
    expect(entitlementActive(row(), now)).toBe(true);
    expect(entitlementActive(row({ premium: false }), now)).toBe(false);
    expect(entitlementActive(row({ revoked_at: "2027-01-01T00:00:00Z" }), now)).toBe(false);
    expect(entitlementActive(null, now)).toBe(false);
  });
  it("with an end date: on until that moment, off from it", () => {
    expect(entitlementActive(row({ expires_at: "2027-01-10T00:00:01+00:00" }), now)).toBe(true);
    expect(entitlementActive(row({ expires_at: "2027-01-10T00:00:00+00:00" }), now)).toBe(false);
    expect(entitlementActive(row({ expires_at: "2026-12-31T00:00:00Z" }), now)).toBe(false);
  });
  it("an unreadable end date is not access", () => {
    expect(entitlementActive(row({ expires_at: "soon" }), now)).toBe(false);
  });
});

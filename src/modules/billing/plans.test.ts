import { expect, it, vi, afterEach } from "vitest";
import { plans, extendAccess, canOperate, publicAccess } from "./plans";

afterEach(() => { vi.unstubAllEnvs(); });

it("only publishes approved businesses in demo mode and disables simulation with a key", () => {
  vi.stubEnv("QETARO_PAYMENT_MODE", "demo");
  vi.stubEnv("CHAPA_SECRET_KEY", "");
  const business = { verificationStatus: "APPROVED", legacyAccess: false, paidUntil: null } as const;
  expect(canOperate(business)).toBe(true);
  expect(publicAccess()).toEqual({ verificationStatus: "APPROVED" });
  for (const verificationStatus of ["SUSPENDED", "PENDING_REVIEW", "REJECTED"] as const) {
    expect(canOperate({ ...business, verificationStatus })).toBe(false);
  }
  vi.stubEnv("CHAPA_SECRET_KEY", "configured");
  expect(canOperate(business)).toBe(false);
  expect(publicAccess()).toHaveProperty("OR");
});

it("offers exactly the agreed prices in ETB", () => {
  expect(plans.map(({ months, amount }) => [months, amount])).toEqual([
    [1, 2000], [3, 5000], [8, 8000], [12, 10000],
  ]);
});

it("renews from the later of now and expiry, using Ethiopian month boundaries", () => {
  const now = new Date("2027-01-30T22:00:00Z");
  expect(extendAccess(null, 1, now).toISOString()).toBe("2027-02-27T22:00:00.000Z");
  expect(extendAccess(new Date(0), 3, now).toISOString()).toBe("2027-04-29T22:00:00.000Z");
  expect(extendAccess(new Date("2028-02-29T08:00:00Z"), 12, now).toISOString())
    .toBe("2029-02-28T08:00:00.000Z");
});

it("preserves legacy access and denies suspended, unverified and expired plans", () => {
  const now = new Date();
  const paid = { verificationStatus: "APPROVED", legacyAccess: false, paidUntil: new Date(+now + 1) } as const;
  expect(canOperate(paid, now)).toBe(true);
  expect(canOperate({ ...paid, paidUntil: now }, now)).toBe(false);
  expect(canOperate({ ...paid, paidUntil: null, legacyAccess: true }, now)).toBe(true);
  expect(canOperate({ ...paid, verificationStatus: "PENDING_REVIEW" }, now)).toBe(false);
  expect(canOperate({ ...paid, verificationStatus: "SUSPENDED", legacyAccess: true }, now)).toBe(false);
});

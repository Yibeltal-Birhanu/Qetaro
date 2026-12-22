import { expect, it } from "vitest";
import { plans, extendAccess, canOperate } from "./plans";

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

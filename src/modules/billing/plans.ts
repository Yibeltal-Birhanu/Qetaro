import { demoPayments } from "./mode";
import { addMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { Business } from "@prisma/client";

export const plans = [
  { months: 1, label: "1 month", amount: 2000 },
  { months: 3, label: "3 months", amount: 5000 },
  { months: 8, label: "8 months", amount: 8000 },
  { months: 12, label: "1 year", amount: 10000 },
] as const;

export function extendAccess(previous: Date | null, months: number, now: Date) {
  const start = previous && previous > now ? previous : now;
  const zone = "Africa/Addis_Ababa";
  return fromZonedTime(addMonths(toZonedTime(start, zone), months), zone);
}

export function canOperate(
  business: Pick<Business, "legacyAccess" | "paidUntil" | "verificationStatus">,
  now = new Date(),
) {
  if (business.verificationStatus === "SUSPENDED") return false;
  return business.legacyAccess || (business.verificationStatus === "APPROVED" &&
    (demoPayments() || (business.paidUntil !== null && business.paidUntil > now)));
}

export function publicAccess() {
  return {
    verificationStatus: "APPROVED" as const,
    ...(demoPayments() ? {} : { OR: [{ legacyAccess: true }, { paidUntil: { gt: new Date() } }] }),
  };
}

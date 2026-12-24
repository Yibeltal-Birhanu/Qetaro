import "server-only";
import { cache } from "react";

import { canOperate } from "@/modules/billing/plans";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, notFound } from "@/lib/errors";
import type { MemberRole } from "@prisma/client";

export interface BusinessAccess {
  businessId: string;
  businessName: string;
  businessSlug: string;
  category: "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";
  verificationStatus: string;
  role: MemberRole;
  homeVisits: boolean;
  enabled: boolean;
  legacyAccess: boolean;
}

const MANAGE_ROLES: MemberRole[] = ["OWNER", "MANAGER"];

export function canManageBusiness(role: MemberRole): boolean {
  return MANAGE_ROLES.includes(role);
}

/**
 * Tenant access is derived from the authenticated user's membership, never from
 * a business id supplied by the client. A missing membership and a missing
 * business produce the same 404 so existence does not leak.
 */
export async function requireBusinessAccess(
  userId: string,
  businessId: string,
  options: { manage?: boolean } = {},
): Promise<BusinessAccess> {
  const member = await db.businessMember.findUnique({
    where: { businessId_userId: { businessId, userId } },
    select: { businessId: true, status: true, role: true, business: { select: {
      name: true, slug: true, category: true, homeVisits: true, verificationStatus: true, legacyAccess: true, paidUntil: true,
    } } },
  });

  if (!member || member.status !== "ACTIVE") throw notFound("Business not found.");
  if (options.manage && !canManageBusiness(member.role)) {
    throw forbidden("Only an owner or manager can change this.");
  }
  if (!canOperate(member.business)) {
    throw forbidden("Business access is inactive. Ask the owner to check verification and billing.");
  }

  return {
    businessId: member.businessId,
    businessName: member.business.name,
    businessSlug: member.business.slug,
    category: member.business.category,
    verificationStatus: member.business.verificationStatus,
    role: member.role,
    homeVisits: member.business.homeVisits,
    enabled: canOperate(member.business),
    legacyAccess: member.business.legacyAccess,
  };
}

// Keep the same primary tenant even when it is awaiting payment.
export async function listBusinessAccess(userId: string): Promise<BusinessAccess[]> {
  const memberships = await listMemberships(userId);
  return memberships[0]?.enabled ? memberships.filter((item) => item.enabled) : [];
}

export const listMemberships = cache(async function listMemberships(userId: string): Promise<BusinessAccess[]> {
  const members = await db.businessMember.findMany({
    where: { userId, status: "ACTIVE" },
    select: { businessId: true, status: true, role: true, business: { select: {
      name: true, slug: true, category: true, homeVisits: true, verificationStatus: true, legacyAccess: true, paidUntil: true,
    } } },
    orderBy: { createdAt: "asc" },
  });

  return members.map((member) => ({
    businessId: member.businessId,
    businessName: member.business.name,
    businessSlug: member.business.slug,
    category: member.business.category,
    verificationStatus: member.business.verificationStatus,
    role: member.role,
    homeVisits: member.business.homeVisits,
    enabled: canOperate(member.business),
    legacyAccess: member.business.legacyAccess,
  }));
});

export async function requirePrimaryBusiness(
  userId: string,
  options: { manage?: boolean } = {},
): Promise<BusinessAccess> {
  const memberships = await listMemberships(userId);
  const first = memberships[0];
  if (!first) throw forbidden("Your account is not linked to a business yet.");
  if (!first.enabled) throw forbidden("Business access is inactive.");
  if (options.manage && !canManageBusiness(first.role)) {
    throw forbidden("Only an owner or manager can change this.");
  }
  return first;
}

/**
 * Business-scoped endpoints accept an optional businessId for users who belong
 * to more than one business. The id is always re-verified against membership.
 */
export async function resolveBusinessForRequest(
  userId: string,
  businessId?: string | null,
  options: { manage?: boolean } = {},
): Promise<BusinessAccess> {
  return businessId
    ? requireBusinessAccess(userId, businessId, options)
    : requirePrimaryBusiness(userId, options);
}

export function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

export function isExclusionViolation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("23P01") || message.includes("appointments_no_overlap");
}

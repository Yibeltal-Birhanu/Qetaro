import "server-only";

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
    include: { business: true },
  });

  if (!member || member.status !== "ACTIVE") throw notFound("Business not found.");
  if (options.manage && !canManageBusiness(member.role)) {
    throw forbidden("Only an owner or manager can change this.");
  }
  if (member.business.verificationStatus === "SUSPENDED") {
    throw forbidden("This business is suspended.");
  }

  return {
    businessId: member.businessId,
    businessName: member.business.name,
    businessSlug: member.business.slug,
    category: member.business.category,
    verificationStatus: member.business.verificationStatus,
    role: member.role,
  };
}

export async function listBusinessAccess(userId: string): Promise<BusinessAccess[]> {
  const members = await db.businessMember.findMany({
    where: { userId, status: "ACTIVE" },
    include: { business: true },
    orderBy: { createdAt: "asc" },
  });

  return members.map((member) => ({
    businessId: member.businessId,
    businessName: member.business.name,
    businessSlug: member.business.slug,
    category: member.business.category,
    verificationStatus: member.business.verificationStatus,
    role: member.role,
  }));
}

export async function requirePrimaryBusiness(
  userId: string,
  options: { manage?: boolean } = {},
): Promise<BusinessAccess> {
  const memberships = await listBusinessAccess(userId);
  const first = memberships[0];
  if (!first) throw forbidden("Your account is not linked to a business yet.");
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

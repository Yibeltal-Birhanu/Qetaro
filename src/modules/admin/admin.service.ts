import "server-only";

import type { BusinessCategory, VerificationStatus } from "@prisma/client";
import { canOperate } from "@/modules/billing/plans";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";

export interface AdminApplication {
  id: string;
  name: string;
  slug: string;
  category: BusinessCategory;
  description: string | null;
  verificationStatus: VerificationStatus;
  listed: boolean;
  createdAt: string;
  branchCount: number;
  serviceCount: number;
  providerCount: number;
}

export async function applicationCounts() {
  const groups = await db.business.groupBy({
    by: ["verificationStatus"],
    _count: { _all: true },
  });
  return Object.fromEntries(groups.map((group) => [group.verificationStatus, group._count._all]));
}

export async function listApplications(status?: VerificationStatus, page = 1, limit = 100): Promise<AdminApplication[]> {
  const businesses = await db.business.findMany({
    where: status ? { verificationStatus: status } : {},
    orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true, name: true, slug: true, category: true, description: true, createdAt: true,
      verificationStatus: true, legacyAccess: true, paidUntil: true,
      branches: {
        select: {
          id: true,
          _count: { select: { services: true, employees: true } },
        },
      },
    },
    skip: (page - 1) * limit,
    take: limit,
  });

  return businesses.map((business) => ({
    id: business.id,
    name: business.name,
    slug: business.slug,
    category: business.category,
    description: business.description,
    verificationStatus: business.verificationStatus,
    listed: business.verificationStatus === "APPROVED" && canOperate(business),
    createdAt: business.createdAt.toISOString(),
    branchCount: business.branches.length,
    serviceCount: business.branches.reduce((sum, branch) => sum + branch._count.services, 0),
    providerCount: business.branches.reduce((sum, branch) => sum + branch._count.employees, 0),
  }));
}

async function getBusinessOrThrow(businessId: string) {
  const business = await db.business.findUnique({
    where: { id: businessId },
    select: { id: true, name: true, verificationStatus: true },
  });
  if (!business) throw notFound("Business not found.");
  return business;
}

export async function approveBusiness(businessId: string, actorId: string, revision?: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({
      where: { id: actorId, isPlatformAdmin: true, status: "ACTIVE" }, select: { id: true },
    });
    if (!admin) throw forbidden();
    await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
    const business = await tx.business.findUnique({
      where: { id: businessId },
      select: { id: true, verificationStatus: true, verifiedAt: true,
        identity: { select: { revision: true, ownerId: true } },
        members: { where: { role: "OWNER", status: "ACTIVE" }, select: { userId: true } } },
    });
    if (!business) throw notFound();
    if (business.verificationStatus === "APPROVED") throw conflict("Already approved.");
    const document = business.identity;
    const reinstating = business.verificationStatus === "SUSPENDED" && business.verifiedAt;
    if (!reinstating && (business.verificationStatus !== "PENDING_REVIEW" || !document || document.revision !== revision ||
      !business.members.some((member) => member.userId === document.ownerId) ||
      !await tx.auditLog.findFirst({ where: { actorId, businessId,
        action: "identity.viewed", entityId: document.revision }, select: { id: true } }))) {
      throw conflict("Open and check the latest owner ID and TIN before approval.");
    }
    await tx.business.update({
      where: { id: business.id },
      data: { verificationStatus: "APPROVED", verifiedAt: new Date(), verificationNote: null },
    });
    await recordAudit(tx, {
      businessId: business.id,
      actorId,
      action: "business.approved",
      entityType: "business",
      entityId: business.id,
      metadata: { previous: business.verificationStatus },
    });
  });
}

export async function rejectBusiness(
  businessId: string,
  actorId: string,
  reason: string,
): Promise<void> {
  if (reason.trim().length < 5) {
    throw validationError("Give a reason of at least 5 characters so the business knows what to fix.");
  }
  const business = await getBusinessOrThrow(businessId);
  if (business.verificationStatus !== "PENDING_REVIEW") throw conflict("Only pending applications can be rejected.");

  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: business.id, verificationStatus: "PENDING_REVIEW" },
      data: { verificationStatus: "REJECTED", verificationNote: reason.trim(), verifiedAt: null },
    });
    await recordAudit(tx, {
      businessId: business.id,
      actorId,
      action: "business.rejected",
      entityType: "business",
      entityId: business.id,
      metadata: { reason: reason.trim() },
    });
  });
}

export async function suspendBusiness(
  businessId: string,
  actorId: string,
  reason: string,
): Promise<void> {
  if (reason.trim().length < 5) {
    throw validationError("Give a reason of at least 5 characters.");
  }
  const business = await getBusinessOrThrow(businessId);
  if (business.verificationStatus !== "APPROVED") throw conflict("Only approved listings can be suspended.");

  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: business.id, verificationStatus: "APPROVED" },
      data: { verificationStatus: "SUSPENDED", verificationNote: reason.trim() },
    });
    await recordAudit(tx, {
      businessId: business.id,
      actorId,
      action: "business.suspended",
      entityType: "business",
      entityId: business.id,
      metadata: { reason: reason.trim() },
    });
  });
}

export interface PlatformOverview {
  totalBusinesses: number;
  pendingBusinesses: number;
  approvedBusinesses: number;
  rejectedBusinesses: number;
  suspendedBusinesses: number;
  totalAppointments: number;
  totalQueueTickets: number;
  businessesByCategory: { category: string; count: number }[];
  businessesByStatus: { status: string; count: number }[];
  appointmentsByStatus: { status: string; count: number }[];

}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const [
    appointmentStats,
    ticketStats,
    categoryStats,
    statusStats,
  ] = await Promise.all([
    db.appointment.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.queueTicket.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.business.groupBy({
      by: ["category"],
      _count: { _all: true },
    }),
    db.business.groupBy({
      by: ["verificationStatus"],
      _count: { _all: true },
    }),
  ]);

  const totalBusinesses = statusStats.reduce((sum, group) => sum + group._count._all, 0);
  const count = (status: VerificationStatus) => statusStats.find(group => group.verificationStatus === status)?._count._all ?? 0;
  const pendingBusinesses = count("PENDING_REVIEW");
  const approvedBusinesses = count("APPROVED");
  const rejectedBusinesses = count("REJECTED");
  const suspendedBusinesses = count("SUSPENDED");

  const totalAppointments = appointmentStats.reduce((sum, s) => sum + s._count._all, 0);
  const totalQueueTickets = ticketStats.reduce((sum, s) => sum + s._count._all, 0);

  return {
    totalBusinesses,
    pendingBusinesses,
    approvedBusinesses,
    rejectedBusinesses,
    suspendedBusinesses,
    totalAppointments,
    totalQueueTickets,
    businessesByCategory: categoryStats.map((s) => ({ category: s.category, count: s._count._all })),
    businessesByStatus: statusStats.map((s) => ({ status: s.verificationStatus, count: s._count._all })),
    appointmentsByStatus: appointmentStats.map((s) => ({ status: s.status, count: s._count._all })),
  };
}

export interface AppointmentTrend {
  date: string;
  count: number;
}

export async function getAppointmentTrends(days: number = 30): Promise<AppointmentTrend[]> {
  const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db.appointment.groupBy({
    by: ["startsAt"],
    where: {
      startsAt: { gte: from },
    },
    _count: { _all: true },
    orderBy: { startsAt: "asc" },
  });

  const byDate = new Map<string, number>();
  for (const row of rows) {
    const dateKey = row.startsAt.toISOString().slice(0, 10);
    byDate.set(dateKey, (byDate.get(dateKey) ?? 0) + row._count._all);
  }

  const result: AppointmentTrend[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000);
    const dateKey = date.toISOString().slice(0, 10);
    result.push({ date: dateKey, count: byDate.get(dateKey) ?? 0 });
  }
  return result;
}

import "server-only";

import type { BusinessCategory, VerificationStatus } from "@prisma/client";
import { canOperate } from "@/modules/billing/plans";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";

export interface AdminApplication {
  id: string;
  name: string;
  slug: string;
  category: BusinessCategory;
  phone: string;
  email: string | null;
  description: string | null;
  verificationStatus: VerificationStatus;
  listed: boolean;
  address: string;
  verificationNote: string | null;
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

export async function listApplications(status?: string): Promise<AdminApplication[]> {
  const businesses = await db.business.findMany({
    where: status ? { verificationStatus: status as never } : {},
    orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
    include: {
      branches: {
        select: {
          id: true,
          address: true,
          services: { select: { id: true } },
          employees: { select: { id: true } },
        },
      },
    },
    take: 100,
  });

  return businesses.map((business) => ({
    id: business.id,
    name: business.name,
    slug: business.slug,
    category: business.category,
    phone: business.phone,
    email: business.email,
    description: business.description,
    verificationStatus: business.verificationStatus,
    listed: business.verificationStatus === "APPROVED" && canOperate(business),
    address: business.branches[0]?.address ?? "",
    verificationNote: business.verificationNote,
    createdAt: business.createdAt.toISOString(),
    branchCount: business.branches.length,
    serviceCount: business.branches.reduce((sum, branch) => sum + branch.services.length, 0),
    providerCount: business.branches.reduce((sum, branch) => sum + branch.employees.length, 0),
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

export async function approveBusiness(businessId: string, actorId: string): Promise<void> {
  const business = await getBusinessOrThrow(businessId);

  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: business.id },
      data: {
        verificationStatus: "APPROVED",
        verifiedAt: new Date(),
        verificationNote: null,
      },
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

  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: business.id },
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

  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: business.id },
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
  recentBusinesses: Omit<AdminApplication, "listed" | "address">[];
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const [
    businesses,
    appointmentStats,
    ticketStats,
    categoryStats,
    statusStats,
  ] = await Promise.all([
    db.business.findMany({
      select: { id: true, name: true, slug: true, category: true, phone: true, email: true, description: true, verificationStatus: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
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

  const totalBusinesses = businesses.length;
  const pendingBusinesses = businesses.filter((b) => b.verificationStatus === "PENDING_REVIEW").length;
  const approvedBusinesses = businesses.filter((b) => b.verificationStatus === "APPROVED").length;
  const rejectedBusinesses = businesses.filter((b) => b.verificationStatus === "REJECTED").length;
  const suspendedBusinesses = businesses.filter((b) => b.verificationStatus === "SUSPENDED").length;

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
    recentBusinesses: businesses.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      category: b.category,
      phone: b.phone ?? "",
      email: b.email ?? null,
      description: b.description ?? null,
      verificationStatus: b.verificationStatus,
      verificationNote: null,
      createdAt: b.createdAt.toISOString(),
      branchCount: 0,
      serviceCount: 0,
      providerCount: 0,
    })),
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

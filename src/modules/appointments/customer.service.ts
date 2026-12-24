import "server-only";

import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";

export interface CustomerAppointment {
  deposit: { paid: string; balance: string; review: boolean } | null;
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  canCancel: boolean;
  canReschedule: boolean;
  business: { name: string; slug: string };
  branch: { id: string; name: string; address: string; timezone: string };
  provider: { id: string; displayName: string; title: string | null; specialty: string | null };
  service: { id: string; name: string; durationMinutes: number; price: string | null; currency: string };
  cancellationPolicyText: string | null;
}

function mapAppointment(
  appointment: {
    deposit: { amount: import("@prisma/client").Prisma.Decimal; total: import("@prisma/client").Prisma.Decimal; review: boolean } | null;
    id: string;
    reference: string;
    status: string;
    startsAt: Date;
    endsAt: Date;
    visitAddress: string | null;
    branch: {
      id: string;
      name: string;
      address: string;
      timezone: string;
      business: {
        name: string;
        homeVisits: boolean;
        slug: string;
        settings: { cancellationCutoffMinutes: number; cancellationPolicyText: string | null } | null;
      };
    };
    employee: { id: string; displayName: string; title: string | null; specialty: string | null };
    service: { id: string; name: string; durationMinutes: number; price: unknown; currency: string };
  },
  now: Date,
): CustomerAppointment {
  const cutoff = appointment.branch.business.settings?.cancellationCutoffMinutes ?? 120;
  const minutesUntilStart = (appointment.startsAt.getTime() - now.getTime()) / 60_000;
  const open = appointment.status === "CONFIRMED" && minutesUntilStart >= cutoff;

  return {
    deposit: appointment.deposit ? {
      paid: appointment.deposit.amount.toFixed(2),
      balance: appointment.deposit.total.minus(appointment.deposit.amount).toFixed(2),
      review: appointment.deposit.review,
    } : null,
    id: appointment.id,
    reference: appointment.reference,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    canCancel: open,
    canReschedule: open,
    business: {
      name: appointment.branch.business.name,
      slug: appointment.branch.business.slug,
    },
    branch: {
      id: appointment.branch.id,
      name: appointment.branch.name,
      address: appointment.branch.business.homeVisits && appointment.visitAddress ? appointment.visitAddress : appointment.branch.address,
      timezone: appointment.branch.timezone,
    },
    provider: appointment.employee,
    service: {
      id: appointment.service.id,
      name: appointment.service.name,
      durationMinutes: appointment.service.durationMinutes,
      price: appointment.deposit?.total.toFixed(2) ?? appointment.service.price?.toString() ?? null,
      currency: appointment.service.currency,
    },
    cancellationPolicyText:
      appointment.branch.business.settings?.cancellationPolicyText ?? null,
  };
}

const includeShape = {
  deposit: { select: { amount: true, total: true, review: true } },
  branch: {
    select: {
      id: true,
      name: true,
      address: true,
      timezone: true,
      business: {
        select: {
          name: true,
          homeVisits: true,
          slug: true,
          settings: {
            select: { cancellationCutoffMinutes: true, cancellationPolicyText: true },
          },
        },
      },
    },
  },
  employee: { select: { id: true, displayName: true, title: true, specialty: true } },
  service: {
    select: { id: true, name: true, durationMinutes: true, price: true, currency: true },
  },
} as const;

export async function listCustomerAppointments(userId: string): Promise<{
  upcoming: CustomerAppointment[];
  past: CustomerAppointment[];
}> {
  const now = new Date();
  const appointments = await db.appointment.findMany({
    where: { customerId: userId },
    include: includeShape,
    orderBy: { startsAt: "desc" },
    take: 100,
  });

  const mapped = appointments.map((appointment) => mapAppointment(appointment, now));
  const upcoming = mapped
    .filter(
      (appointment) =>
        new Date(appointment.endsAt).getTime() >= now.getTime() &&
        appointment.status !== "CANCELLED" &&
        appointment.status !== "RESCHEDULED",
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = mapped.filter(
    (appointment) =>
      new Date(appointment.endsAt).getTime() < now.getTime() ||
      appointment.status === "CANCELLED" ||
      appointment.status === "RESCHEDULED",
  );

  return { upcoming, past };
}

export async function getCustomerAppointment(
  userId: string,
  appointmentId: string,
): Promise<CustomerAppointment> {
  const appointment = await db.appointment.findFirst({
    where: { id: appointmentId, customerId: userId },
    include: includeShape,
  });
  if (!appointment) throw notFound("Appointment not found.");
  return mapAppointment(appointment, new Date());
}

export async function findCustomerByPhone(phone: string) {
  return db.user.findUnique({
    where: { phone, isPlatformAdmin: false, status: "ACTIVE", memberships: { none: { status: "ACTIVE" } } },
    select: { id: true, fullName: true, phone: true },
  });
}

import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { forbidden, validationError } from "@/lib/errors";
import { listMemberships } from "@/modules/identity/access";
import { endOfLocalDay, localDateKey, startOfLocalDay } from "@/lib/datetime";
import { ACTIVE_APPOINTMENT_STATUSES, isActiveAppointmentStatus } from "./status";

export async function visitOwner() {
  const user = await requireUser();
  const business = (await listMemberships(user.id))[0];
  if (user.isPlatformAdmin || business?.role !== "OWNER" || !business.homeVisits) {
    throw forbidden("Sign in with your home visit owner account.");
  }
  return { business, user: { id: user.id, fullName: user.fullName, phone: user.phone, home: "/visits" } };
}

export async function visitDay(businessId: string, requested?: string | null) {
  const settings = await db.businessSettings.findUniqueOrThrow({ where: { businessId } });
  const zone = settings.timezone;
  const today = localDateKey(new Date(), zone);
  const date = requested || today;
  if (!z.string().date().safeParse(date).success) throw validationError("Choose a valid date.");
  const branch = { businessId };
  const [rows, next, services] = await Promise.all([
    db.appointment.findMany({
      where: { branch, startsAt: { gte: startOfLocalDay(date, zone), lt: endOfLocalDay(date, zone) } },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        reference: true,
        startsAt: true,
        endsAt: true,
        status: true,
        visitAddress: true,
        customer: { select: { fullName: true, phone: true } },
        service: { select: { name: true } },
        employee: { select: { displayName: true } },
      },
    }),
    db.appointment.findFirst({
      where: {
        branch,
        startsAt: { gte: endOfLocalDay(date, zone) },
        status: { in: ACTIVE_APPOINTMENT_STATUSES },
      },
      orderBy: { startsAt: "asc" },
      select: { startsAt: true },
    }),
    db.service.findMany({
      where: { branch, active: true },
      orderBy: { name: "asc" },
      select: { name: true, durationMinutes: true, price: true, currency: true },
    }),
  ]);
  return {
    today,
    date,
    zone,
    services,
    nextDate: next ? localDateKey(next.startsAt, zone) : null,
    paused: settings.bookingPaused,
    buffer: settings.bufferMinutes,
    visits: rows.map(({ customer, service, employee, visitAddress, ...row }) => ({
      ...row,
      name: customer.fullName,
      service: service.name,
      provider: employee.displayName,
      phone: isActiveAppointmentStatus(row.status) ? customer.phone : null,
      address: isActiveAppointmentStatus(row.status) ? visitAddress : null,
    })),
  };
}

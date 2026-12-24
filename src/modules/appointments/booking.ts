import "server-only";
import { demoPayments } from "@/modules/billing/mode";

import { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { db } from "@/lib/db";
import { conflict, notFound, slotUnavailable, validationError } from "@/lib/errors";
import { formatAppointmentReference } from "@/lib/brand";
import {
  isExclusionViolation,
  isPrismaUniqueViolation,
} from "@/modules/identity/access";
import { recordAudit } from "@/modules/audit/service";
import { enqueueNotification } from "@/modules/notifications/outbox";
import {
  assertAppointmentTransition,
  type AppointmentStatus,
} from "@/modules/appointments/status";
import { calculateAvailability } from "@/modules/scheduling/availability";
import {
  buildAvailabilityInput,
  loadProviderDay,
  loadService,
} from "@/modules/scheduling/data";

export type BookingSource = "ONLINE" | "STAFF";

export interface BookingCommand {
  actorUserId: string | null;
  customerId: string;
  source: BookingSource;
  /**
   * Required for staff bookings: the authenticated member's business. The
   * provider and service are rejected unless they belong to this business, so a
   * client-supplied id can never widen access.
   */
  businessId?: string | null;
  providerId: string;
  serviceId: string;
  branchId?: string | null;
  startsAt: Date;
  visitAddress?: string | null;
  customerNote?: string | null;
  idempotencyKey?: string | null;
  freeOnly?: boolean;
  demoTotal?: string;
  now?: Date;
}

export interface BookingResult {
  appointmentId: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  replayed: boolean;
}

function replay(
  appointment: {
    id: string;
    reference: string;
    status: string;
    startsAt: Date;
    endsAt: Date;
  },
): BookingResult {
  return {
    appointmentId: appointment.id,
    reference: appointment.reference,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    replayed: true,
  };
}

function availabilityReasonMessage(reason: string | null): string {
  switch (reason) {
    case "PAUSED":
      return "This business has paused new bookings. Try another day or call the branch.";
    case "STALE_CALENDAR":
      return "This calendar has not been reviewed recently, so online booking is paused for now.";
    case "NO_PROVIDER_SCHEDULE":
      return "This provider is not working that day.";
    case "NO_BUSINESS_HOURS":
      return "The branch is closed that day.";
    case "PAST_DATE":
      return "That date has already passed.";
    case "NO_FREE_SLOTS":
      return "No times are free for that day. Try another day.";
    default:
      return "The selected time is no longer available.";
  }
}

async function nextReference(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<{ value: bigint }[]>`
    SELECT nextval('appointment_reference_seq') AS value
  `;
  const value = rows[0]?.value;
  if (value === undefined) throw new Error("Appointment reference sequence is unavailable.");
  return formatAppointmentReference(Number(value));
}

export async function checkBooking(
  tx: Prisma.TransactionClient,
  command: BookingCommand,
) {
  const now = command.now ?? new Date();

  const employeeBranch = await tx.employee.findUnique({
    where: { id: command.providerId },
    select: {
      branchId: true,
      branch: { select: { timezone: true } },
    },
  });
  if (!employeeBranch) throw notFound("Provider not found.");

  const dateKey = formatInTimeZone(
    command.startsAt,
    employeeBranch.branch.timezone,
    "yyyy-MM-dd",
  );

  // Serializes bookings and time blocks for one provider. The exclusion
  // constraint remains the backstop if this code path ever regresses.
  // The parameter reaches PostgreSQL as text, so the cast is required for the
  // uuid comparison (and therefore for the lock to be taken at all).
  await tx.$queryRaw`SELECT id FROM employees WHERE id = ${command.providerId}::uuid FOR UPDATE`;

  const data = await loadProviderDay(tx, {
    providerId: command.providerId,
    serviceId: command.serviceId,
    dateKey,
  });
  if (!data) throw notFound("Provider not found.");
  if (data.business.verificationStatus !== "APPROVED") {
    throw notFound("Provider not found.");
  }
  // Tenant isolation: a staff booking may only touch the caller's own business.
  if (command.businessId && data.business.id !== command.businessId) {
    throw notFound("Provider not found.");
  }
  if (command.branchId && command.branchId !== data.branch.id) {
    throw validationError("That provider does not work at the selected branch.");
  }

  const service = await loadService(tx, command.serviceId);
  if (!service || !service.active || service.branchId !== data.branch.id) {
    throw notFound("Service not found.");
  }
  if (data.business.homeVisits && (command.visitAddress?.trim().length ?? 0) < 8) {
    throw validationError("Enter a visit address with an area and landmark.");
  }
  if (command.demoTotal !== undefined && (!demoPayments() || !service.price?.gt(0) ||
      service.currency !== "ETB" || !service.price.equals(command.demoTotal))) {
    throw conflict("Refresh the service price before confirming your booking.");
  }
  if (command.freeOnly && (!service.price?.isZero() || service.currency !== "ETB")) {
    throw conflict("A verified deposit is required for this service.");
  }
  if (!data.serviceEligible) {
    throw validationError("That provider does not offer this service.");
  }

  const availability = calculateAvailability(
    buildAvailabilityInput(data, service, dateKey, now, {
      // Staff may book inside the public lead time. Customers may not.
      minLeadTimeMinutes: command.source === "STAFF" ? 0 : undefined,
    }),
  );

  const requestedStart = command.startsAt.getTime();
  const slot = availability.slots.find(
    (candidate) => new Date(candidate.startsAt).getTime() === requestedStart,
  );
  if (!slot) throw slotUnavailable(availabilityReasonMessage(availability.reason));

  if (data.settings.maxActiveAppointments > 0) {
    const activeCount = await tx.appointment.count({
      where: {
        customerId: command.customerId,
        status: { in: ["CONFIRMED", "ARRIVED", "IN_SERVICE"] },
        endsAt: { gt: now },
      },
    });
    if (activeCount >= data.settings.maxActiveAppointments) {
      throw conflict(
        `This customer already has ${activeCount} upcoming appointments. Cancel one before booking another.`,
      );
    }
  }

  return { data, service, requestedStart };
}

export async function performBooking(
  tx: Prisma.TransactionClient,
  command: BookingCommand,
  reservedDuration?: number,
): Promise<BookingResult> {
  const { data, service, requestedStart } = await checkBooking(tx, command);
  if (reservedDuration !== undefined && service.durationMinutes !== reservedDuration) {
    throw conflict("Service duration changed during checkout.");
  }
  const reference = await nextReference(tx);
  const endsAt = new Date(requestedStart + service.durationMinutes * 60_000);

  const appointment = await tx.appointment.create({
    data: {
      branchId: data.branch.id,
      employeeId: data.employee.id,
      serviceId: service.id,
      customerId: command.customerId,
      createdBy: command.source === "STAFF" ? command.actorUserId : null,
      startsAt: command.startsAt,
      endsAt,
      status: "CONFIRMED",
      source: command.source,
      reference,
      visitAddress: data.business.homeVisits ? command.visitAddress?.trim() : null,
      customerNote: command.customerNote?.trim() || null,
    },
    select: {
      id: true,
      reference: true,
      status: true,
      startsAt: true,
      endsAt: true,
    },
  });

  await tx.appointmentStatusHistory.create({
    data: {
      appointmentId: appointment.id,
      fromStatus: null,
      toStatus: "CONFIRMED",
      actorId: command.actorUserId,
      reason: command.source === "STAFF" ? "Booked by staff" : "Booked online",
    },
  });

  await recordAudit(tx, {
    businessId: data.business.id,
    actorId: command.actorUserId,
    action: "appointment.created",
    entityType: "appointment",
    entityId: appointment.id,
    metadata: {
      reference: appointment.reference,
      source: command.source,
      ...(command.demoTotal ? { paymentMode: "demo", total: command.demoTotal } : {}),
      providerId: data.employee.id,
      serviceId: service.id,
      startsAt: command.startsAt.toISOString(),
    },
  });

  await enqueueNotification(tx, {
    businessId: data.business.id,
    userId: command.customerId,
    channel: "IN_APP",
    templateKey: "appointment.confirmed",
    payload: {
      reference: appointment.reference,
      businessName: data.business.name,
      branchName: data.branch.name,
      providerName: data.employee.displayName,
      serviceName: service.name,
      startsAt: command.startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    },
  });

  return {
    appointmentId: appointment.id,
    reference: appointment.reference,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    replayed: false,
  };
}

/**
 * Books an appointment. Repeating the same idempotency key for the same user
 * returns the original result instead of creating a second appointment.
 */
export async function createAppointment(command: BookingCommand): Promise<BookingResult> {
  if (command.source === "ONLINE") {
    const simulate = demoPayments() && command.demoTotal !== undefined;
    command = { ...command, freeOnly: !simulate };
  }
  const runInTransaction = () =>
    db.$transaction((tx) => performBooking(tx, command), {
      timeout: 20_000,
      maxWait: 10_000,
    });

  if (!command.idempotencyKey) {
    try {
      return await runInTransaction();
    } catch (error) {
      if (isExclusionViolation(error)) throw slotUnavailable();
      throw error;
    }
  }

  const scope = "appointments.create";
  // Captured outside the transaction callback so the narrowing survives the closure.
  const idempotencyKey = command.idempotencyKey;
  const where = {
    userId_scope_key: {
      userId: command.customerId,
      scope,
      key: idempotencyKey,
    },
  };

  try {
    return await db.$transaction(
      async (tx) => {
        const existing = await tx.idempotencyKey.findUnique({ where });
        if (existing) {
          if (existing.appointmentId) {
            const appointment = await tx.appointment.findUnique({
              where: { id: existing.appointmentId },
              select: {
                id: true,
                reference: true,
                status: true,
                startsAt: true,
                endsAt: true,
              },
            });
            if (appointment) return replay(appointment);
          }
          throw conflict("This booking is already being processed. Please wait a moment.");
        }

        await tx.idempotencyKey.create({
          data: {
            userId: command.customerId,
            scope,
            key: idempotencyKey,
          },
        });

        const result = await performBooking(tx, command);

        await tx.idempotencyKey.update({
          where,
          data: { appointmentId: result.appointmentId, responseStatus: 201 },
        });

        return result;
      },
      { timeout: 20_000, maxWait: 10_000 },
    );
  } catch (error) {
    if (isExclusionViolation(error)) throw slotUnavailable();
    if (isPrismaUniqueViolation(error)) {
      const existing = await db.idempotencyKey.findUnique({ where });
      if (existing?.appointmentId) {
        const appointment = await db.appointment.findUnique({
          where: { id: existing.appointmentId },
          select: {
            id: true,
            reference: true,
            status: true,
            startsAt: true,
            endsAt: true,
          },
        });
        if (appointment) return replay(appointment);
      }
      throw conflict("This booking is already being processed. Please wait a moment.");
    }
    throw error;
  }
}

async function loadAppointmentForActor(
  tx: Prisma.TransactionClient,
  appointmentId: string,
) {
  await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId}::uuid FOR UPDATE`;
  const appointment = await tx.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      branch: {
        select: {
          id: true,
          name: true,
          businessId: true,
          business: {
            select: {
              id: true,
              name: true,
              settings: { select: { cancellationCutoffMinutes: true } },
            },
          },
        },
      },
      employee: { select: { id: true, displayName: true, userId: true, active: true } },
      service: { select: { id: true, name: true, durationMinutes: true } },
      customer: { select: { id: true, fullName: true } },
    },
  });
  if (!appointment) throw notFound("Appointment not found.");
  return appointment;
}

export async function cancelAppointment(params: {
  appointmentId: string;
  actorUserId: string;
  asStaff: boolean;
  businessId?: string;
  reason?: string | null;
  now?: Date;
}): Promise<{ status: string }> {
  const now = params.now ?? new Date();

  return db.$transaction(async (tx) => {
    const appointment = await loadAppointmentForActor(tx, params.appointmentId);

    if (params.asStaff) {
      if (!params.businessId || appointment.branch.businessId !== params.businessId) {
        throw notFound("Appointment not found.");
      }
    } else if (appointment.customer.id !== params.actorUserId) {
      throw notFound("Appointment not found.");
    }

    if (appointment.status !== "CONFIRMED" && appointment.status !== "ARRIVED") {
      throw conflict("This appointment can no longer be cancelled.");
    }

    if (!params.asStaff) {
      const cutoff = appointment.branch.business.settings?.cancellationCutoffMinutes ?? 120;
      const minutesUntilStart = (appointment.startsAt.getTime() - now.getTime()) / 60_000;
      if (minutesUntilStart < cutoff) {
        throw conflict(
          `Online cancellation closes ${cutoff} minutes before the appointment. Call the branch instead.`,
        );
      }
    }

    await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancellationReason: params.reason?.trim() || (params.asStaff ? "Cancelled by staff" : "Cancelled by customer"),
      },
    });

    await tx.appointmentDeposit.updateMany({
      where: { appointmentId: appointment.id }, data: { review: true },
    });
    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: appointment.id,
        fromStatus: appointment.status,
        toStatus: "CANCELLED",
        actorId: params.actorUserId,
        reason: params.reason?.trim() || null,
      },
    });

    await recordAudit(tx, {
      businessId: appointment.branch.businessId,
      actorId: params.actorUserId,
      action: "appointment.cancelled",
      entityType: "appointment",
      entityId: appointment.id,
      metadata: { reference: appointment.reference, asStaff: params.asStaff },
    });

    await enqueueNotification(tx, {
      businessId: appointment.branch.businessId,
      userId: appointment.customer.id,
      channel: "IN_APP",
      templateKey: "appointment.cancelled",
      payload: {
        reference: appointment.reference,
        startsAt: appointment.startsAt.toISOString(),
        businessName: appointment.branch.business.name,
      },
    });

    return { status: "CANCELLED" };
  });
}

export async function rescheduleAppointment(params: {
  appointmentId: string;
  actorUserId: string;
  asStaff: boolean;
  businessId?: string;
  startsAt: Date;
  now?: Date;
}): Promise<BookingResult> {
  const now = params.now ?? new Date();

  try {
    return await db.$transaction(
      async (tx) => {
        const original = await loadAppointmentForActor(tx, params.appointmentId);

        if (params.asStaff) {
          if (!params.businessId || original.branch.businessId !== params.businessId) {
            throw notFound("Appointment not found.");
          }
        } else if (original.customer.id !== params.actorUserId) {
          throw notFound("Appointment not found.");
        }

        if (original.status !== "CONFIRMED") {
          throw conflict("Only a confirmed appointment can be rescheduled.");
        }
        if (original.startsAt.getTime() === params.startsAt.getTime()) {
          throw validationError("Choose a different time to reschedule to.");
        }

        if (!params.asStaff) {
          const cutoff =
            original.branch.business.settings?.cancellationCutoffMinutes ?? 120;
          const minutesUntilStart = (original.startsAt.getTime() - now.getTime()) / 60_000;
          if (minutesUntilStart < cutoff) {
            throw conflict(
              `Online changes close ${cutoff} minutes before the appointment. Call the branch instead.`,
            );
          }
        }

        const result = await performBooking(tx, {
          actorUserId: params.actorUserId,
          customerId: original.customer.id,
          source: params.asStaff ? "STAFF" : "ONLINE",
          providerId: original.employee.id,
          serviceId: original.service.id,
          branchId: original.branch.id,
          visitAddress: original.visitAddress,
          customerNote: original.customerNote,
          startsAt: params.startsAt,
          now,
        });

        await tx.appointment.update({
          where: { id: original.id },
          data: { status: "RESCHEDULED", rescheduledToId: result.appointmentId },
        });

        await tx.appointmentDeposit.updateMany({
          where: { appointmentId: original.id },
          data: { appointmentId: result.appointmentId },
        });

        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: original.id,
            fromStatus: original.status,
            toStatus: "RESCHEDULED",
            actorId: params.actorUserId,
            reason: `Moved to ${result.reference}`,
          },
        });

        await recordAudit(tx, {
          businessId: original.branch.businessId,
          actorId: params.actorUserId,
          action: "appointment.rescheduled",
          entityType: "appointment",
          entityId: original.id,
          metadata: {
            fromReference: original.reference,
            toReference: result.reference,
            toAppointmentId: result.appointmentId,
          },
        });

        return result;
      },
      { timeout: 25_000, maxWait: 10_000 },
    );
  } catch (error) {
    if (isExclusionViolation(error)) throw slotUnavailable();
    throw error;
  }
}

export async function transitionAppointment(params: {
  assignedOnly?: boolean;
  businessId: string;
  appointmentId: string;
  actorUserId: string;
  to: AppointmentStatus;
  reason?: string | null;
  now?: Date;
}): Promise<{ status: string }> {
  const now = params.now ?? new Date();

  return db.$transaction(async (tx) => {
    const appointment = await loadAppointmentForActor(tx, params.appointmentId);
    if (appointment.branch.businessId !== params.businessId ||
      (params.assignedOnly && (!appointment.employee.active || appointment.employee.userId !== params.actorUserId))) {
      throw notFound("Appointment not found.");
    }

    try {
      assertAppointmentTransition(appointment.status, params.to);
    } catch {
      throw conflict("That change is not allowed from the current state.");
    }

    await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: params.to,
        ...(params.to === "CANCELLED"
          ? { cancelledAt: now, cancellationReason: params.reason?.trim() || "Cancelled by staff" }
          : {}),
      },
    });

    if (params.to === "CANCELLED") {
      await tx.appointmentDeposit.updateMany({
        where: { appointmentId: appointment.id }, data: { review: true },
      });
    }
    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: appointment.id,
        fromStatus: appointment.status,
        toStatus: params.to,
        actorId: params.actorUserId,
        reason: params.reason?.trim() || null,
      },
    });

    await recordAudit(tx, {
      businessId: params.businessId,
      actorId: params.actorUserId,
      action: `appointment.${params.to.toLowerCase()}`,
      entityType: "appointment",
      entityId: appointment.id,
      metadata: { reference: appointment.reference, from: appointment.status },
    });

    return { status: params.to };
  });
}

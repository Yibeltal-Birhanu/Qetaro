import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound } from "@/lib/errors";
import { formatLocalTime, localDateKey } from "@/lib/datetime";
import { requirePrimaryBusiness } from "@/modules/identity/access";
import { canTransitionQueueTicket, QUEUE_TICKET_STATUSES, supportsWalkInQueue } from "./rules";

export async function queueContext(actorId: string) {
  const business = await requirePrimaryBusiness(actorId);
  if (business.role === "PROVIDER" || business.homeVisits || !supportsWalkInQueue(business.category) || business.verificationStatus !== "APPROVED") {
    throw forbidden("Walk-ins are unavailable for this business.");
  }
  const branch = await db.branch.findFirst({
    where: { businessId: business.businessId, isActive: true }, orderBy: { createdAt: "asc" },
  });
  if (!branch) throw notFound("No active branch.");
  const queueDate = new Date(localDateKey(new Date(), branch.timezone));
  const scope = { businessId: business.businessId, branchId: branch.id, queueDate };
  return { scope, branch };
}

const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("issue"), id: z.string().uuid(), serviceId: z.string().uuid() }),
  z.object({ action: z.literal("change"), id: z.string().uuid(), status: z.enum(QUEUE_TICKET_STATUSES) }),
]);

export async function manageTicket(actorId: string, data: FormData) {
  const input = command.parse(Object.fromEntries(data));
  const { scope } = await queueContext(actorId);
  const { branchId, queueDate } = scope;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM branches WHERE id = ${branchId}::uuid FOR UPDATE`;
    const session = await tx.queueSession.upsert({
      where: { branchId_queueDate: { branchId, queueDate } },
      create: { ...scope, openedBy: actorId }, update: {},
    });
    if (session.status !== "OPEN") throw conflict("Today’s queue is closed.");
    const ticket = await tx.queueTicket.findFirst({ where: { ...scope, id: input.id } });
    if (input.action === "issue") {
      if (ticket) return;
      if (session.intakePaused) throw conflict("New tickets are paused.");
      const service = await tx.service.findFirst({
        where: { id: input.serviceId, branchId, active: true },
      });
      if (!service) throw notFound("Service unavailable.");
      const counter = await tx.queueCounter.upsert({
        where: { branchId_queueDate: { branchId, queueDate } },
        create: { branchId, queueDate, lastNumber: 1 }, update: { lastNumber: { increment: 1 } },
      });
      await tx.queueTicket.create({
        data: { ...scope, id: input.id, serviceId: service.id, sessionId: session.id,
          ticketNumber: counter.lastNumber, events: { create: { actorId, toStatus: "WAITING" } } },
      });
      return;
    }
    if (!ticket || !canTransitionQueueTicket(ticket.status, input.status)) {
      throw conflict("Ticket has changed. Refresh the queue.");
    }
    const now = new Date();
    await tx.queueTicket.update({
      where: { id: ticket.id, status: ticket.status },
      data: {
        status: input.status,
        calledAt: input.status === "CALLED" ? now : undefined,
        startedAt: input.status === "SERVING" ? now : undefined,
        completedAt: input.status === "COMPLETED" ? now : undefined,
        events: { create: { actorId, fromStatus: ticket.status, toStatus: input.status } },
      },
    });
  });
}

export async function openTickets(actorId: string) {
  const { scope, branch } = await queueContext(actorId);
  const tickets = await db.queueTicket.findMany({
    where: { ...scope, status: { in: ["WAITING", "CALLED", "SERVING", "SKIPPED"] } },
    select: { id: true, ticketNumber: true, status: true, createdAt: true, service: { select: { name: true } } },
    orderBy: { ticketNumber: "asc" },
  });
  return tickets.map((ticket) => ({
    id: ticket.id,
    number: ticket.ticketNumber,
    service: ticket.service.name,
    status: ticket.status,
    joined: formatLocalTime(ticket.createdAt, branch.timezone),
  }));
}

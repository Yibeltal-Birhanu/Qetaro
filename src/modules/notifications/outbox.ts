import "server-only";

import type { NotificationChannel, Prisma } from "@prisma/client";

type DbLike = Pick<Prisma.TransactionClient, "notificationOutbox">;

export interface OutboxMessage {
  businessId?: string | null;
  userId?: string | null;
  channel?: NotificationChannel;
  templateKey: string;
  payload: Prisma.InputJsonValue;
  scheduledAt?: Date;
}

/**
 * Notifications are written to an outbox inside the booking transaction. A
 * provider outage can never invalidate a confirmed booking.
 */
export async function enqueueNotification(tx: DbLike, message: OutboxMessage): Promise<void> {
  await tx.notificationOutbox.create({
    data: {
      businessId: message.businessId ?? null,
      userId: message.userId ?? null,
      channel: message.channel ?? "IN_APP",
      templateKey: message.templateKey,
      payload: message.payload,
      scheduledAt: message.scheduledAt ?? new Date(),
    },
  });
}

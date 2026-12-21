import "server-only";

import type { Prisma } from "@prisma/client";

type DbLike = Pick<Prisma.TransactionClient, "auditLog">;

export interface AuditEntry {
  businessId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAudit(tx: DbLike, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({
    data: {
      businessId: entry.businessId ?? null,
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      metadata: entry.metadata ?? {},
    },
  });
}

import { z } from "zod";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { forbidden } from "@/lib/errors";
import { db } from "@/lib/db";
import { recordAudit } from "@/modules/audit/service";
import { visitDay, visitOwner } from "@/modules/appointments/visits";

export async function GET(request: Request) {
  try {
    const { user, business } = await visitOwner();
    const query = new URL(request.url).searchParams;
    const day =
      business.enabled && !query.has("session")
        ? await visitDay(business.businessId, query.get("date"))
        : null;
    return apiJson(request, { user, name: business.businessName, status: business.verificationStatus, day });
  } catch (error) {
    return apiError(request, error);
  }
}

export async function POST(request: Request) {
  try {
    const { user, business } = await visitOwner();
    if (!business.enabled) throw forbidden();
    const input = await parseJson(
      request,
      z.object({
        paused: z.boolean(),
        buffer: z.number().int().min(0).max(240),
      }),
    );
    const businessId = business.businessId;
    await db.$transaction(async (tx) => {
      await tx.businessSettings.update({
        where: { businessId },
        data: { bookingPaused: input.paused, bufferMinutes: input.buffer },
      });
      await recordAudit(tx, {
        actorId: user.id,
        businessId,
        action: "visits.availability",
        entityType: "business",
        entityId: businessId,
        metadata: input,
      });
    });
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

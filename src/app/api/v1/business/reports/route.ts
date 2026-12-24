import { apiError, apiJson } from "@/lib/http";
import { requireActor } from "@/lib/auth";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { getBusinessReport } from "@/modules/appointments/report.service";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const businessAccess = await resolveBusinessForRequest(actor.userId, undefined, { manage: true });
    const { searchParams } = new URL(request.url);
    const dateKey = searchParams.get("date") ?? undefined;

    const report = await getBusinessReport(businessAccess.businessId, dateKey ?? new Date().toISOString().slice(0, 10));

    return apiJson(request, { report });
  } catch (error) {
    return apiError(request, error);
  }
}

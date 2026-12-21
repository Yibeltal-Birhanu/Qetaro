import { requireUser } from "@/lib/auth";
import { apiError, apiJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { removeSchedule } from "@/modules/scheduling/scheduling.service";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ providerId: string; scheduleId: string }> },
) {
  try {
    const user = await requireUser();
    const { scheduleId } = await params;
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    await removeSchedule(access.businessId, scheduleId);
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

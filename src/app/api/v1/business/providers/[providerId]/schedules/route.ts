import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { addSchedule, scheduleInputSchema } from "@/modules/scheduling/scheduling.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ providerId: string }> },
) {
  try {
    const user = await requireUser();
    const { providerId } = await params;
    const body = await parseJson(request, scheduleInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const schedule = await addSchedule(access.businessId, providerId, body);
    return apiJson(request, schedule, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

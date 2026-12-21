import { requireUser } from "@/lib/auth";
import { apiError, apiJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { confirmCalendarCurrent } from "@/modules/scheduling/scheduling.service";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const result = await confirmCalendarCurrent(access.businessId, user.id);
    return apiJson(request, result);
  } catch (error) {
    return apiError(request, error);
  }
}

import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import {
  hoursInputSchema,
  profileInputSchema,
  updateBranchHours,
  updateBusinessProfile,
} from "@/modules/directory/settings.service";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJson(request, profileInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    await updateBusinessProfile(access.businessId, user.id, body);
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJson(request, hoursInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    await updateBranchHours(access.businessId, user.id, body);
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

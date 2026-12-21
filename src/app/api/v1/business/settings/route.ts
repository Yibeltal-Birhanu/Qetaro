import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { policyInputSchema, updatePolicies } from "@/modules/directory/settings.service";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJson(request, policyInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    await updatePolicies(access.businessId, user.id, body);
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { createProvider, providerInputSchema } from "@/modules/scheduling/scheduling.service";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJson(request, providerInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const provider = await createProvider(access.businessId, body);
    return apiJson(request, provider, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

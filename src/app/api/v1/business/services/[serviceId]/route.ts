import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { serviceInputSchema, updateService } from "@/modules/catalog/catalog.service";

const bodySchema = serviceInputSchema.partial();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ serviceId: string }> },
) {
  try {
    const user = await requireUser();
    const { serviceId } = await params;
    const body = await parseJson(request, bodySchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const service = await updateService(access.businessId, serviceId, body);
    return apiJson(request, service);
  } catch (error) {
    return apiError(request, error);
  }
}

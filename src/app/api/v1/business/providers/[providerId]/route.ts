import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { setProviderActive, setProviderServices } from "@/modules/scheduling/scheduling.service";

const bodySchema = z
  .object({
    active: z.boolean().optional(),
    serviceIds: z.array(z.string().uuid()).max(50).optional(),
  })
  .refine((value) => value.active !== undefined || value.serviceIds !== undefined, {
    message: "Send active or serviceIds.",
  });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ providerId: string }> },
) {
  try {
    const user = await requireUser();
    const { providerId } = await params;
    const body = await parseJson(request, bodySchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });

    if (body.serviceIds !== undefined) {
      await setProviderServices(access.businessId, providerId, body.serviceIds);
    }
    const result =
      body.active === undefined
        ? { id: providerId }
        : await setProviderActive(access.businessId, providerId, body.active);

    return apiJson(request, result);
  } catch (error) {
    return apiError(request, error);
  }
}

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { createService, serviceInputSchema } from "@/modules/catalog/catalog.service";

const bodySchema = serviceInputSchema.extend({
  branchId: z.string().uuid("Choose a branch."),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJson(request, bodySchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const service = await createService(access.businessId, body.branchId, body);
    return apiJson(request, service, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

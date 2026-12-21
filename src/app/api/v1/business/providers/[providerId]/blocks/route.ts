import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { blockInputSchema, createBlock } from "@/modules/scheduling/scheduling.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ providerId: string }> },
) {
  try {
    const user = await requireUser();
    const { providerId } = await params;
    const body = await parseJson(request, blockInputSchema);
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const block = await createBlock(access.businessId, providerId, user.id, body);
    return apiJson(request, block, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

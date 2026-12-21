import { requireUser } from "@/lib/auth";
import { apiError, apiJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { removeBlock } from "@/modules/scheduling/scheduling.service";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ blockId: string }> },
) {
  try {
    const user = await requireUser();
    const { blockId } = await params;
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    await removeBlock(access.businessId, blockId, user.id);
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

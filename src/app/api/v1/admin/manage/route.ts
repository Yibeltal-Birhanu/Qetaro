import { requireUser } from "@/lib/auth";
import { forbidden } from "@/lib/errors";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { changeSchema, manage } from "@/modules/admin/manage";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!user.isPlatformAdmin) throw forbidden();
    const input = await parseJson(request, changeSchema);
    return apiJson(request, await manage(user.id, input));
  } catch (error) {
    return apiError(request, error);
  }
}

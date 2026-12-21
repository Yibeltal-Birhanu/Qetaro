import { apiError, apiJson } from "@/lib/http";
import { logout } from "@/modules/identity/auth.service";

export async function POST(request: Request) {
  try {
    await logout();
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error);
  }
}

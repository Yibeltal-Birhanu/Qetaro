import { apiError, apiJson, parseJson } from "@/lib/http";
import { login, loginInputSchema } from "@/modules/identity/auth.service";

export async function POST(request: Request) {
  try {
    const input = await parseJson(request, loginInputSchema);
    const user = await login(input, false, true);
    return apiJson(request, { user });
  } catch (error) {
    return apiError(request, error);
  }
}

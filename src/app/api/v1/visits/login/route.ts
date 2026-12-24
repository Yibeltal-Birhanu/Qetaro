import { apiError, apiJson, parseJson } from "@/lib/http";
import { login, loginInputSchema } from "@/modules/identity/auth.service";

export async function POST(request: Request) {
  try {
    const user = await login(await parseJson(request, loginInputSchema), "visits");
    return apiJson(request, { user: { ...user, home: "/visits" } });
  } catch (error) {
    return apiError(request, error);
  }
}

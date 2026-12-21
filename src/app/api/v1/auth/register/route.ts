import { apiError, apiJson, parseJson } from "@/lib/http";
import { registerCustomer, registerInputSchema } from "@/modules/identity/auth.service";

export async function POST(request: Request) {
  try {
    const input = await parseJson(request, registerInputSchema);
    const user = await registerCustomer(input);
    return apiJson(request, { user }, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

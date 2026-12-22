import { apiError, apiJson } from "@/lib/http";
import { requireCustomer } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const { id, fullName, phone } = await requireCustomer();
    return apiJson(request, { user: { id, fullName, phone } });
  } catch (error) {
    return apiError(request, error);
  }
}

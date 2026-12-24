import { z } from "zod";
import { requireCustomer } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { verifyDeposit } from "@/modules/appointments/deposits";

export async function POST(request: Request) {
  try {
    const user = await requireCustomer();
    const { id } = await parseJson(request, z.object({ id: z.string().uuid() }));
    return apiJson(request, await verifyDeposit(id, user.id));
  } catch (error) {
    return apiError(request, error);
  }
}

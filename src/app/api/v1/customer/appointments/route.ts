import { apiError, apiJson } from "@/lib/http";
import { requireCustomer } from "@/lib/auth";
import { listCustomerAppointments } from "@/modules/appointments/customer.service";

export async function GET(request: Request) {
  try {
    const { id } = await requireCustomer();
    return apiJson(request, await listCustomerAppointments(id));
  } catch (error) {
    return apiError(request, error);
  }
}

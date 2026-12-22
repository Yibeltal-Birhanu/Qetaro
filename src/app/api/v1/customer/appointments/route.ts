import { customerDeposits } from "@/modules/appointments/deposits";
import { apiError, apiJson } from "@/lib/http";
import { requireCustomer } from "@/lib/auth";
import { listCustomerAppointments } from "@/modules/appointments/customer.service";

export async function GET(request: Request) {
  try {
    const { id } = await requireCustomer();
    const [visits, deposits] = await Promise.all([listCustomerAppointments(id), customerDeposits(id)]);
    return apiJson(request, { ...visits, deposits });
  } catch (error) {
    return apiError(request, error);
  }
}

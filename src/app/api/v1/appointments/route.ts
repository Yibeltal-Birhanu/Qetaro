import { z } from "zod";
import { requireCustomer } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { demoPayments } from "@/modules/billing/mode";
import { conflict } from "@/lib/errors";
import { startDeposit } from "@/modules/appointments/deposits";
import { createAppointment, type BookingCommand } from "@/modules/appointments/booking";

const bodySchema = z.object({
  demoPayment: z.boolean().optional(),
  expectedTotal: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).optional(),
  branchId: z.string().uuid().optional(),
  providerId: z.string().uuid("Choose a provider."),
  serviceId: z.string().uuid("Choose a service."),
  startsAt: z.string().datetime({ offset: true, message: "Choose a valid time." }),
  visitAddress: z.string().trim().min(1, "Enter a home visit address.").max(300).optional(),
  customerNote: z.string().trim().max(300).optional().or(z.literal("")),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireCustomer();
    const body = await parseJson(request, bodySchema);

    const command: BookingCommand = {
      actorUserId: user.id,
      customerId: user.id,
      source: "ONLINE",
      providerId: body.providerId,
      serviceId: body.serviceId,
      branchId: body.branchId ?? null,
      startsAt: new Date(body.startsAt),
      visitAddress: body.visitAddress,
      customerNote: body.customerNote?.trim() || null,
      idempotencyKey: body.idempotencyKey ?? null,
    };
    if (body.expectedTotal === undefined || Number(body.expectedTotal) !== 0) {
      if (demoPayments() || body.demoPayment) {
        if (!demoPayments() || !body.demoPayment || !body.expectedTotal || !command.idempotencyKey) {
          throw conflict("Payment options changed. Refresh the page or update the app and try again.");
        }
        const result = await createAppointment({ ...command, demoTotal: body.expectedTotal });
        return apiJson(request, { ...result, demoPayment: true }, { status: result.replayed ? 200 : 201 });
      }
      const mobile = request.headers.get("x-qetaro-client") === "customer-app";
      return apiJson(request, await startDeposit(command, user.phone, body.expectedTotal, mobile));
    }
    const result = await createAppointment(command);
    return apiJson(request, result, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

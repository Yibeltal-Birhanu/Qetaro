import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { forbidden, validationError } from "@/lib/errors";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { createAppointment } from "@/modules/appointments/booking";
import { findCustomerByPhone } from "@/modules/appointments/customer.service";

const bodySchema = z.object({
  businessId: z.string().uuid().optional(),
  providerId: z.string().uuid("Choose a provider."),
  serviceId: z.string().uuid("Choose a service."),
  customerPhone: z.string().trim().min(7).max(24),
  startsAt: z.string().datetime({ offset: true, message: "Choose a valid time." }),
  visitAddress: z.string().trim().min(1, "Enter a home visit address.").max(300).optional(),
  customerNote: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (user.isPlatformAdmin) throw forbidden("Use a business account to schedule appointments.");
    const body = await parseJson(request, bodySchema);
    const access = await resolveBusinessForRequest(user.id, body.businessId);

    if (access.role === "PROVIDER") throw forbidden("Ask reception to add an appointment.");
    const phone = normalizeEthiopianPhone(body.customerPhone);
    if (!phone) {
      throw validationError("Enter a valid Ethiopian mobile number, for example 0912 345 678.");
    }

    // Staff book registered customers only; no silent account creation.
    const customer = await findCustomerByPhone(phone);
    if (!customer) {
      throw validationError(
        "Enter the phone number of an active customer account.",
      );
    }

    const result = await createAppointment({
      actorUserId: user.id,
      customerId: customer.id,
      source: "STAFF",
      businessId: access.businessId,
      providerId: body.providerId,
      serviceId: body.serviceId,
      branchId: null,
      startsAt: new Date(body.startsAt),
      visitAddress: body.visitAddress,
      customerNote: body.customerNote?.trim() || null,
    });

    return apiJson(request, { ...result, customerName: customer.fullName }, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

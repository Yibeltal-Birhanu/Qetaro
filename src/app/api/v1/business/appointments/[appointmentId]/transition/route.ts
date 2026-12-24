import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { transitionAppointment } from "@/modules/appointments/booking";
import { APPOINTMENT_STATUSES } from "@/modules/appointments/status";

const bodySchema = z.object({
  businessId: z.string().uuid().optional(),
  to: z.enum(APPOINTMENT_STATUSES),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> },
) {
  try {
    const user = await requireUser();
    const { appointmentId } = await params;
    const body = await parseJson(request, bodySchema);
    const access = await resolveBusinessForRequest(user.id, body.businessId);

    const result = await transitionAppointment({
      businessId: access.businessId,
      assignedOnly: access.role === "PROVIDER",
      appointmentId,
      actorUserId: user.id,
      to: body.to,
      reason: body.reason?.trim() || null,
    });

    return apiJson(request, result);
  } catch (error) {
    return apiError(request, error);
  }
}

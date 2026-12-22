import { requireBookingUser } from "@/lib/auth";
import { apiError, apiJson } from "@/lib/http";
import { cancelAppointment } from "@/modules/appointments/booking";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> },
) {
  try {
    const user = await requireBookingUser(request);
    const { appointmentId } = await params;

    let reason: string | null = null;
    try {
      const body = (await request.json()) as { reason?: unknown };
      if (typeof body.reason === "string" && body.reason.trim()) {
        reason = body.reason.trim().slice(0, 300);
      }
    } catch {
      // The confirmation dialog sends an empty body; a reason is optional.
    }

    const result = await cancelAppointment({
      appointmentId,
      actorUserId: user.id,
      asStaff: false,
      reason,
    });

    return apiJson(request, result);
  } catch (error) {
    return apiError(request, error);
  }
}

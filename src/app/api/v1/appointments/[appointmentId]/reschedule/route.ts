import { z } from "zod";
import { requireBookingUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { rescheduleAppointment } from "@/modules/appointments/booking";

const bodySchema = z.object({
  startsAt: z.string().datetime({ offset: true, message: "Choose a valid time." }),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> },
) {
  try {
    const user = await requireBookingUser(request);
    const { appointmentId } = await params;
    const body = await parseJson(request, bodySchema);

    const result = await rescheduleAppointment({
      appointmentId,
      actorUserId: user.id,
      asStaff: false,
      startsAt: new Date(body.startsAt),
    });

    return apiJson(request, result, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

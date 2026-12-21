import { apiError, apiJson } from "@/lib/http";
import { getActor } from "@/lib/auth";
import { unauthenticated, forbidden } from "@/lib/errors";
import { getPlatformOverview, getAppointmentTrends } from "@/modules/admin/admin.service";

export async function GET(request: Request) {
  try {
    const actor = await getActor();
    if (!actor) throw unauthenticated();
    if (!actor.isPlatformAdmin) throw forbidden("Platform admin access required.");

    const { searchParams } = new URL(request.url);
    const days = Math.min(Math.max(Number(searchParams.get("days") ?? "30"), 1), 90);

    const [overview, trends] = await Promise.all([
      getPlatformOverview(),
      getAppointmentTrends(days),
    ]);

    return apiJson(request, { overview, trends });
  } catch (error) {
    return apiError(request, error);
  }
}

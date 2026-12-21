import { z } from "zod";
import { apiError, apiJson, parseQuery } from "@/lib/http";
import { getProviderAvailability } from "@/modules/scheduling/scheduling.service";

const querySchema = z.object({
  serviceId: z.string().uuid("Choose a service."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD form."),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ providerId: string }> },
) {
  try {
    const { providerId } = await params;
    const query = parseQuery(request.url, querySchema);
    const availability = await getProviderAvailability({
      providerId,
      serviceId: query.serviceId,
      dateKey: query.date,
    });
    return apiJson(request, availability);
  } catch (error) {
    return apiError(request, error);
  }
}

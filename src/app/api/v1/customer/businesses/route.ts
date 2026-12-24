import { z } from "zod";
import { apiError, apiJson, parseQuery } from "@/lib/http";
import { searchBusinesses } from "@/modules/directory/directory.service";

const filters = z.object({
  homeVisits: z.enum(["true", "false"]).optional(),
  q: z.string().trim().max(100).optional(),
  category: z.enum(["CLINIC", "SALON", "BARBERSHOP", "SPA"]).optional(),
});

export async function GET(request: Request) {
  try {
    const query = parseQuery(request.url, filters);
    const businesses = await searchBusinesses({ ...query, homeVisits: query.homeVisits === undefined ? undefined : query.homeVisits === "true", limit: 50 });
    return apiJson(request, { businesses });
  } catch (error) {
    return apiError(request, error);
  }
}

import { apiError, apiJson } from "@/lib/http";
import { getBusinessProfile } from "@/modules/directory/directory.service";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    return apiJson(request, await getBusinessProfile(slug));
  } catch (error) {
    return apiError(request, error);
  }
}

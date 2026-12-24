import { validationError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { createProvider, providerInputSchema } from "@/modules/scheduling/scheduling.service";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const access = await resolveBusinessForRequest(user.id, undefined, { manage: true });
    const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data");
    const form = multipart ? await request.formData() : null;
    const photo = form?.get("photo");
    if (photo != null && !(photo instanceof File)) throw validationError("Choose a photo.");
    let body;
    if (form) {
      let details: unknown;
      try { details = JSON.parse(String(form.get("provider"))); }
      catch { throw validationError("Check the worker details."); }
      const parsed = providerInputSchema.safeParse(details);
      if (!parsed.success) throw validationError("Check the worker details and working hours.");
      body = parsed.data;
    } else {
      body = await parseJson(request, providerInputSchema);
    }
    const provider = await createProvider(access.businessId, body, photo ?? undefined);
    return apiJson(request, provider, { status: 201 });
  } catch (error) {
    return apiError(request, error);
  }
}

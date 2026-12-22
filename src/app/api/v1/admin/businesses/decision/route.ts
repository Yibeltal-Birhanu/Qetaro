import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { forbidden, validationError } from "@/lib/errors";
import {
  approveBusiness,
  rejectBusiness,
  suspendBusiness,
} from "@/modules/admin/admin.service";

const bodySchema = z.object({
  businessId: z.string().uuid(),
  revision: z.string().uuid().optional(),
  decision: z.enum(["approve", "reject", "suspend"]),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!user.isPlatformAdmin) throw forbidden("Platform administrators only.");

    const body = await parseJson(request, bodySchema);
    if (body.decision !== "approve" && (body.reason ?? "").trim().length < 5) {
      throw validationError("Give a reason of at least 5 characters.");
    }

    if (body.decision === "approve") {
      await approveBusiness(body.businessId, user.id, body.revision);
    } else if (body.decision === "reject") {
      await rejectBusiness(body.businessId, user.id, body.reason ?? "");
    } else {
      await suspendBusiness(body.businessId, user.id, body.reason ?? "");
    }

    return apiJson(request, { ok: true, decision: body.decision });
  } catch (error) {
    return apiError(request, error);
  }
}

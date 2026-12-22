import { z } from "zod";
import { verifyCheckout } from "@/modules/billing/chapa";

export async function GET(request: Request) {
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("payment"));
  if (!id.success) return new Response(null, { status: 400 });
  const returning = new URL(request.url).searchParams.has("return");
  let status: number;
  try {
    status = await verifyCheckout(id.data) ? 204 : 202;
  } catch {
    status = 503;
  }
  if (returning && process.env.APP_URL) {
    return Response.redirect(new URL(`/business?payment=${id.data}`, process.env.APP_URL));
  }
  return new Response(null, { status });
}

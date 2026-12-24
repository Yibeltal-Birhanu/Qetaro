import { z } from "zod";
import { verifyDeposit } from "@/modules/appointments/deposits";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = z.string().uuid().safeParse(query.get("payment"));
  if (!id.success) return new Response(null, { status: 400 });
  let status = 503;
  try {
    const deposit = await verifyDeposit(id.data);
    status = deposit.status === "PENDING" ? 202 : 204;
  } catch {
    // Chapa can retry. The customer can also request verification from the app.
  }
  if (query.get("return") === "web" && process.env.APP_URL) {
    return Response.redirect(new URL("/appointments", process.env.APP_URL), 303);
  }
  if (query.has("return")) {
    return new Response("Return to TeraHub and open Appointments to check your payment and booking reference.", {
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(null, { status });
}

export const POST = GET;

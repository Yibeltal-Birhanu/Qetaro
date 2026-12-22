import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    // Include the latest required table so missing migrations fail readiness.
    await db.$queryRaw`SELECT 1 FROM appointment_deposits LIMIT 1`;
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { headers, status: 503 });
  }
}

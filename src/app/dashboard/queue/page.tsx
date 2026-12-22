import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { manageTicket, queueContext, openTickets } from "@/modules/queue/service";
import { PageHeader } from "@/components/ui/card";
import { QueueBoard } from "./queue-board";

async function change(data: FormData) {
  "use server";
  try {
    const actor = await requireUser();
    if (data.get("action") !== "refresh") await manageTicket(actor.id, data);
    return { tickets: await openTickets(actor.id), requestId: randomUUID() };
  } catch (error) {
    return { error: error instanceof AppError ? error.message : "Unable to update the ticket. Refresh and try again." };
  }
}

export default async function QueuePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/queue");
  const { branch } = await queueContext(user.id).catch((error) => {
    if (error instanceof AppError) redirect("/dashboard");
    throw error;
  });
  const [services, tickets] = await Promise.all([
    db.service.findMany({ where: { branchId: branch.id, active: true }, orderBy: { name: "asc" } }),
    openTickets(user.id),
  ]);
  return (
    <>
      <PageHeader title="Walk-ins" eyebrow={branch.name} description="Today’s tickets in arrival order. Check the appointment calendar before starting a service." />
      <QueueBoard change={change} initial={{ tickets, requestId: randomUUID() }}
        services={services.map(({ id, name }) => ({ id, name }))} />
    </>
  );
}

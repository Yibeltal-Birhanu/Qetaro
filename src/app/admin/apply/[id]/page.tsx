import { z } from "zod";
import { redirect, notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { ApplicationForm } from "@/app/business/forms";
import { demoPayments } from "@/modules/billing/mode";
import { recordAudit } from "@/modules/audit/service";

export default async function Application({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const owner = await db.user.findFirst({
    where: { id, status: "ACTIVE", isPlatformAdmin: false, memberships: { none: { status: "ACTIVE" } } },
    select: { fullName: true, email: true, phone: true },
  });
  if (!owner) notFound();
  await recordAudit(db, { actorId: user.id, entityType: "user", entityId: id, action: "admin.view.owner" });
  return (
    <>
      <h1 className="display text-3xl">New listing for {owner.fullName}</h1>
      <p className="mb-6 mt-2 text-ink-soft">
        Use the owner’s verified details with their permission. Once submitted, this account becomes an owner
        account. The usual ID review still applies.
      </p>
      <ApplicationForm owner={id} email={owner.email} phone={owner.phone} demo={demoPayments()} />
    </>
  );
}

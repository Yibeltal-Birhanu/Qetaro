import { demoPayments } from "@/modules/billing/mode";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { requireUser } from "@/lib/auth";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate, minutesToLabel } from "@/lib/datetime";
import { viewIdentity } from "@/modules/onboarding/identity";
import { Review } from "./review";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const date = (value: Date) => formatLocalDate(value, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm");

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const business = await db.business.findUnique({
    where: { id },
    include: {
      identity: { select: { revision: true, uploadedAt: true, ownerId: true } },
      members: { include: { user: { select: { fullName: true, phone: true, email: true } } } },
      settings: true,
      branches: { include: {
        hours: { orderBy: { weekday: "asc" } },
        services: { include: { employeeServices: { select: { employeeId: true } } } },
        employees: { include: { schedules: { orderBy: { weekday: "asc" } } } },
      } },
    },
  });
  if (!business) notFound();
  async function openIdentity() {
    "use server";
    const actor = await requireUser();
    return viewIdentity(id, actor.id);
  }

  const settings = business.settings;
  return (
    <div className="break-words">
      <Link href="/admin/verification" className="text-sm font-medium text-brand">← All applications</Link>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{business.homeVisits && "Independent · Home visits · "}{categoryLabel(business.category)} · Applied {date(business.createdAt)}</p>
          <h1 className="display mt-2 text-3xl">{business.name}</h1>
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 divide-y divide-line rounded-surface border border-line bg-surface text-sm">
          <section className="space-y-2 p-5">
            <h2 className="text-title font-semibold">Business profile</h2>
            <p>{business.description || "No description provided"}</p>
            <p>{business.phone} · {business.email || "No email provided"}</p>
            <p>Subscription · {business.legacyAccess ? "Existing business" : business.paidUntil ? `Paid through ${date(business.paidUntil)}` : demoPayments() ? "Test mode (no charge)" : "No payment yet"}</p>
            {business.verifiedAt && <p>Verified {date(business.verifiedAt)}</p>}
            {business.verificationNote && <p className="text-warning">Review note · {business.verificationNote}</p>}
          </section>
          <section className="space-y-3 p-5">
            <h2 className="text-title font-semibold">Owners and team accounts</h2>
            {business.members.map((member) => (
              <div key={member.id}>
                <p className="font-medium">{member.user.fullName} · {member.role} · {member.status}</p>
                <p className="text-ink-soft">{member.user.phone} {member.user.email}</p>
                {member.userId === business.identity?.ownerId && <p className="text-brand">ID submitted {date(business.identity.uploadedAt)}</p>}
              </div>
            ))}
          </section>
          {business.branches.map((branch) => (
            <section className="space-y-4 p-5" key={branch.id}>
              <div>
                <h2 className="text-title font-semibold">{branch.name} · {branch.isActive ? "Active" : "Inactive"}</h2>
                <p>{branch.area} · {branch.address}</p>
              </div>
              <h3 className="font-semibold">Hours · {branch.timezone}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {branch.hours.map((h) => <li key={h.id}>{days[h.weekday]} · {h.isClosed ? "Closed" : `${minutesToLabel(h.openMinute)} – ${minutesToLabel(h.closeMinute)}`}</li>)}
              </ul>
              <h3 className="font-semibold">Services and prices</h3>
              {branch.services.map((service) => (
                <div key={service.id}>
                  <p>{service.name} · {service.durationMinutes} min · {service.price ? `${service.currency} ${service.price.toString()}` : "Price on request"} {!service.active && "· Inactive"}</p>
                  <p className="text-ink-soft">{service.description}</p>
                  <p className="text-ink-soft">{branch.employees.filter((employee) => service.employeeServices.some((link) => link.employeeId === employee.id)).map((employee) => employee.displayName).join(", ") || "No assigned staff"}</p>
                </div>
              ))}
              <h3 className="font-semibold">Staff schedules</h3>
              {branch.employees.map((person) => (
                <div key={person.id}>
                  <p>{person.displayName} {person.title} {person.specialty} {!person.active && "· Inactive"}</p>
                  <p className="text-ink-soft">{person.bio}</p>
                  <p className="text-ink-soft">{person.schedules.map((s) => `${days[s.weekday]} ${minutesToLabel(s.startMinute)}–${minutesToLabel(s.endMinute)}`).join(" · ") || "No schedule"}</p>
                </div>
              ))}
            </section>
          ))}
          {settings && (
            <section className="space-y-2 p-5">
              <h2 className="text-title font-semibold">Booking rules</h2>
              <p>{settings.bookingPaused ? "Paused" : "Enabled"} · {settings.bookingHorizonDays} days ahead · {settings.minLeadTimeMinutes} min notice</p>
              <p>{settings.slotIntervalMinutes} min intervals · {settings.bufferMinutes} min buffer · {settings.lateGraceMinutes} min grace period</p>
              <p>Cancel at least {settings.cancellationCutoffMinutes} minutes ahead. {settings.cancellationPolicyText}</p>
            </section>
          )}
        </div>
        <Review key={`${business.identity?.revision ?? id}-${business.verificationStatus}`} businessId={id} status={business.verificationStatus}
          submitted={Boolean(business.identity)} canReinstate={Boolean(!business.identity && business.verifiedAt && business.verificationStatus === "SUSPENDED")}
          load={openIdentity} />
      </div>
    </div>
  );
}

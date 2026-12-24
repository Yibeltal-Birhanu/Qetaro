import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { recordAudit } from "@/modules/audit/service";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { ManageButton } from "@/components/admin/manage-button";
import { QueueTicketStatus } from "@prisma/client";
import { formatLocalDateTime, localDateKey, startOfLocalDay, endOfLocalDay } from "@/lib/datetime";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { APPOINTMENT_STATUSES } from "@/modules/appointments/status";
import { z } from "zod";

const sections = {
  accounts: ["Accounts", "Find people by name, phone or email. Suspension ends all active sessions."],
  listings: [
    "Businesses & home visits",
    "Manage public details and branch services. Open verification to review owner documents or suspend a listing.",
  ],
  professionals: [
    "Professionals",
    "Manage worker profiles. Activate a profile and assign services and hours before it can accept bookings.",
  ],
  services: [
    "Services",
    "Edit prices and durations. Archive a service to stop new bookings while retaining its history.",
  ],
  queues: [
    "Walk-ins",
    "Check ticket progress across locations. Queue operations stay with the team serving the customer.",
  ],
  bookings: [
    "Appointments",
    "Look up a booking reference or business. Only the customer and the assigned business can change a booking.",
  ],
  activity: [
    "Audit log",
    "Review actions by time, administrator and business. Times are in East Africa Time.",
  ],
} as const;
const secondary = buttonClass({ variant: "secondary", size: "sm" });
const size = 20;
const field = "rounded-control border border-line-strong bg-surface px-3 py-2 text-sm";

function Row({
  title,
  detail,
  state,
  children,
}: {
  title: string;
  detail: string;
  state: string;
  children?: React.ReactNode;
}) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0 flex-1 basis-64 break-words">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{title}</h2>
          <span className="rounded-full bg-sunken px-2 py-1 text-xs font-medium text-ink-soft">
            {state.replaceAll("_", " ")}
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-soft">{detail}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </article>
  );
}

function ProfessionalFields({
  person,
}: {
  person?: { displayName: string; title: string | null; bio: string | null };
}) {
  return (
    <>
      <label>
        Display name
        <input name="name" required minLength={2} maxLength={120} defaultValue={person?.displayName} />
      </label>
      <label>
        Title
        <input name="title" maxLength={120} defaultValue={person?.title ?? ""} />
      </label>
      <label>
        Public bio
        <textarea
          className={field + " block w-full"}
          name="bio"
          maxLength={1000}
          defaultValue={person?.bio ?? ""}
        />
      </label>
    </>
  );
}

function ServiceFields({ service }: { service?: { name: string; durationMinutes: number; price: unknown } }) {
  return (
    <>
      <label>
        Service name
        <input name="name" required minLength={2} maxLength={120} defaultValue={service?.name} />
      </label>
      <label>
        Duration in minutes
        <input
          name="duration"
          type="number"
          min={5}
          max={480}
          required
          defaultValue={service?.durationMinutes ?? 30}
        />
      </label>
      <label>
        Price in ETB
        <input
          name="price"
          type="number"
          step="0.01"
          min={0}
          required
          defaultValue={String(service?.price ?? "")}
        />
      </label>
    </>
  );
}

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ q?: string; page?: string; filter?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");
  const { section } = await params;
  if (!Object.hasOwn(sections, section)) notFound();
  const [title, description] = sections[section as keyof typeof sections];
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = z.coerce.number().int().min(1).max(100000).catch(1).parse(query.page);
  const options: Record<string, readonly string[]> = {
    accounts: ["ACTIVE", "SUSPENDED", "CUSTOMERS", "OWNERS"],
    listings: ["HOME", "SHOP", "APPROVED", "SUSPENDED", "PENDING_REVIEW"],
    professionals: ["ACTIVE", "INACTIVE"],
    services: ["ACTIVE", "ARCHIVED"],
    queues: Object.values(QueueTicketStatus),
    bookings: ["TODAY", ...APPOINTMENT_STATUSES],
    activity: ["ADMIN"],
  };
  const filters = options[section] ?? [];
  const filter = typeof query.filter === "string" && filters.includes(query.filter) ? query.filter : "";
  const text = { contains: q, mode: "insensitive" as const };
  const paging = { skip: (page - 1) * size, take: size + 1 };
  const link = (n: number) => "?" + new URLSearchParams({ q, filter, page: String(n) });
  const rows: React.ReactNode[] = [];
  if (section !== "activity")
    await recordAudit(db, {
      actorId: user.id,
      action: "admin.view." + section,
      entityType: section,
      metadata: { page, filter },
    });
  if (section === "accounts") {
    const users = await db.user.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && {
          OR: [{ fullName: text }, { phone: normalizeEthiopianPhone(q) ?? text }, { email: text }],
        }),
        ...(filter === "CUSTOMERS"
          ? { isPlatformAdmin: false, memberships: { none: { status: "ACTIVE" } } }
          : filter === "OWNERS"
            ? { memberships: { some: { status: "ACTIVE", role: "OWNER" } } }
            : filter === "ACTIVE" || filter === "SUSPENDED"
              ? { status: filter }
              : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        status: true,
        isPlatformAdmin: true,
        memberships: {
          where: { status: "ACTIVE" },
          select: { role: true, business: { select: { name: true } } },
        },
        _count: { select: { sessions: { where: { expiresAt: { gt: new Date() } } } } },
      },
    });
    for (const u of users) {
      const role = u.isPlatformAdmin
        ? "Administrator"
        : u.memberships.map((m) => m.role + " · " + m.business.name).join(", ") || "Customer";
      const active = u.status === "ACTIVE";
      rows.push(
        <Row
          key={u.id}
          title={u.fullName}
          state={u.status}
          detail={[role, u.phone, u.email, u._count.sessions + " sessions"].filter(Boolean).join(" · ")}
        >
          {!u.isPlatformAdmin && (
            <>
              {!u.memberships.length && active && (
                <Link prefetch={false} className={secondary} href={"/admin/apply/" + u.id}>
                  Add listing
                </Link>
              )}
              <ManageButton label="Edit name" subject={u.fullName} values={{ action: "editUser", id: u.id }}>
                <label>
                  Full name
                  <input name="name" minLength={2} maxLength={120} required defaultValue={u.fullName} />
                </label>
              </ManageButton>
              {u._count.sessions > 0 && (
                <ManageButton
                  label="End sessions"
                  subject={u.fullName}
                  values={{ action: "logout", id: u.id }}
                />
              )}
              <ManageButton
                label={active ? "Suspend" : "Restore"}
                danger={active}
                subject={u.fullName + " · " + u.phone}
                values={{ action: "access", id: u.id, status: active ? "SUSPENDED" : "ACTIVE" }}
              />
            </>
          )}
        </Row>,
      );
    }
  } else if (section === "listings") {
    const businesses = await db.business.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ name: text }, { phone: text }, { slug: text }] }),
        ...(filter === "HOME" || filter === "SHOP"
          ? { homeVisits: filter === "HOME" }
          : filter
            ? { verificationStatus: z.enum(["APPROVED", "SUSPENDED", "PENDING_REVIEW"]).parse(filter) }
            : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        description: true,
        homeVisits: true,
        verificationStatus: true,
        branches: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            area: true,
            employees: { where: { active: true }, select: { id: true, displayName: true } },
          },
        },
      },
    });
    for (const b of businesses)
      rows.push(
        <Row
          key={b.id}
          title={b.name}
          state={b.verificationStatus}
          detail={[
            b.homeVisits ? "Home visits" : "On site",
            b.phone,
            b.branches.map((v) => v.area).join(", "),
          ].join(" · ")}
        >
          <Link prefetch={false} className={secondary} href={"/admin/verification/" + b.id}>
            Review
          </Link>
          <ManageButton label="Edit listing" subject={b.name} values={{ action: "listing", id: b.id }}>
            <label>
              Public name
              <input name="name" required defaultValue={b.name} maxLength={120} />
            </label>
            <label>
              Contact phone
              <input name="phone" required defaultValue={b.phone} />
            </label>
            <label>
              Email
              <input name="email" type="email" defaultValue={b.email ?? ""} />
            </label>
            <label>
              Description
              <textarea
                name="description"
                className={field + " block w-full"}
                defaultValue={b.description ?? ""}
                maxLength={1000}
              />
            </label>
          </ManageButton>
          {b.branches.map((v) => (
            <ManageButton
              key={v.id}
              label={b.branches.length > 1 ? "Add professional · " + v.name : "Add professional"}
              subject={b.name + " · New profiles start inactive."}
              values={{ action: "addProfessional", id: v.id }}
            >
              <ProfessionalFields />
            </ManageButton>
          ))}
          {b.branches
            .filter((v) => v.employees.length)
            .map((v) => (
              <ManageButton
                key={v.id}
                label={b.branches.length > 1 ? "Add service · " + v.name : "Add service"}
                subject={b.name + " · " + v.name}
                values={{ action: "newService", id: v.id }}
              >
                <ServiceFields />
                <label>
                  Professional
                  <select name="provider" required>
                    {v.employees.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName}
                      </option>
                    ))}
                  </select>
                </label>
              </ManageButton>
            ))}
        </Row>,
      );
  } else if (section === "professionals") {
    const people = await db.employee.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ displayName: text }, { branch: { business: { name: text } } }] }),
        ...(filter ? { active: filter === "ACTIVE" } : {}),
      },
      select: {
        id: true,
        displayName: true,
        title: true,
        bio: true,
        active: true,
        branch: { select: { name: true, business: { select: { name: true } } } },
        _count: { select: { services: true, schedules: true } },
      },
    });
    for (const person of people)
      rows.push(
        <Row
          key={person.id}
          state={person.active ? "Active" : "Inactive"}
          title={person.displayName}
          detail={[
            person.branch.business.name,
            person.branch.name,
            person.title,
            person._count.services + " services",
            person._count.schedules + " shifts",
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <ManageButton
            label="Edit professional"
            subject={person.branch.business.name}
            values={{ action: "professional", id: person.id }}
          >
            <ProfessionalFields person={person} />
          </ManageButton>
          <ManageButton
            label={person.active ? "Deactivate" : "Activate"}
            danger={person.active}
            subject={person.displayName + " · " + person.branch.business.name}
            values={{
              action: "availability",
              id: person.id,
              state: person.active ? "deactivate" : "activate",
            }}
          />
        </Row>,
      );
  } else if (section === "services") {
    const services = await db.service.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ name: text }, { branch: { business: { name: text } } }] }),
        ...(filter ? { active: filter === "ACTIVE" } : {}),
      },
      include: { branch: { select: { name: true, business: { select: { name: true } } } } },
    });
    for (const s of services)
      rows.push(
        <Row
          key={s.id}
          state={s.active ? "Active" : "Archived"}
          title={s.name}
          detail={[
            s.branch.business.name,
            s.branch.name,
            s.durationMinutes + " min",
            s.price === null ? "Price on request" : "ETB " + s.price,
          ].join(" · ")}
        >
          <ManageButton
            label="Edit service"
            subject={s.branch.business.name}
            values={{ action: "service", id: s.id }}
          >
            <ServiceFields service={s} />
          </ManageButton>
          {!s.active && (
            <ManageButton
              label="Delete unused service"
              danger
              subject={
                "Permanently delete " + s.name + " at " + s.branch.business.name + "? This cannot be undone."
              }
              values={{ action: "deleteService", id: s.id }}
            />
          )}
          <ManageButton
            label={s.active ? "Archive" : "Publish"}
            danger={s.active}
            subject={s.name + " · " + s.branch.business.name}
            values={{ action: "visibility", id: s.id, state: s.active ? "archive" : "publish" }}
          />
        </Row>,
      );
  } else if (section === "queues") {
    const tickets = await db.queueTicket.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q ? { business: { name: text } } : {}),
        ...(filter ? { status: z.nativeEnum(QueueTicketStatus).parse(filter) } : {}),
      },
      select: {
        id: true,
        ticketNumber: true,
        status: true,
        createdAt: true,
        business: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });
    for (const ticket of tickets)
      rows.push(
        <Row
          key={ticket.id}
          title={"Ticket #" + ticket.ticketNumber}
          state={ticket.status}
          detail={[ticket.business.name, ticket.branch.name, formatLocalDateTime(ticket.createdAt)].join(
            " · ",
          )}
        />,
      );
  } else if (section === "bookings") {
    const today = localDateKey(new Date());
    const visits = await db.appointment.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ reference: text }, { branch: { business: { name: text } } }] }),
        ...(filter === "TODAY"
          ? {
              startsAt: { gte: startOfLocalDay(today), lt: endOfLocalDay(today) },
              status: { notIn: ["CANCELLED", "RESCHEDULED"] },
            }
          : filter
            ? { status: z.enum(APPOINTMENT_STATUSES).parse(filter) }
            : {}),
      },
      select: {
        id: true,
        reference: true,
        status: true,
        startsAt: true,
        source: true,
        history: { orderBy: { createdAt: "asc" }, select: { id: true, toStatus: true, createdAt: true } },
        branch: { select: { business: { select: { name: true, homeVisits: true } } } },
      },
    });
    for (const v of visits)
      rows.push(
        <Row
          key={v.id}
          state={v.status}
          title={v.reference}
          detail={[
            formatLocalDateTime(v.startsAt),
            v.branch.business.name,
            v.branch.business.homeVisits ? "Home visit" : "On site",
            v.source,
          ].join(" · ")}
        >
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-brand">Status history</summary>
            <ol className="mt-2 space-y-1">
              {v.history.map((h) => (
                <li key={h.id}>
                  {formatLocalDateTime(h.createdAt)} · {h.toStatus.replaceAll("_", " ")}
                </li>
              ))}
            </ol>
          </details>
        </Row>,
      );
  } else {
    const logs = await db.auditLog.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ action: text }, { actor: { fullName: text } }, { business: { name: text } }] }),
        ...(filter ? { action: { startsWith: "admin." } } : {}),
      },
      select: {
        id: true,
        action: true,
        createdAt: true,
        entityType: true,
        actor: { select: { fullName: true } },
        business: { select: { name: true } },
        metadata: true,
      },
    });
    for (const a of logs) {
      const reason = a.action.startsWith("admin.")
        ? z.object({ reason: z.string() }).safeParse(a.metadata)
        : null;
      rows.push(
        <Row
          key={a.id}
          title={a.action}
          state={a.entityType}
          detail={[
            formatLocalDateTime(a.createdAt),
            a.actor?.fullName ?? "System",
            a.business?.name,
            reason?.success ? reason.data.reason : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        />,
      );
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="Platform administration"
        title={title}
        description={description}
        action={
          section === "accounts" ? (
            <ManageButton
              label="Create account"
              primary
              subject="Create a customer account. You can add a listing after registration."
              values={{ action: "createUser" }}
            >
              <label>
                Full name
                <input name="name" required minLength={2} maxLength={120} />
              </label>
              <label>
                Mobile number
                <input name="phone" type="tel" required />
              </label>
              <label>
                Email (optional)
                <input name="email" type="email" />
              </label>
              <label>
                Initial password
                <input name="password" type="password" autoComplete="new-password" required minLength={8} />
              </label>
            </ManageButton>
          ) : section === "listings" || section === "services" || section === "professionals" ? (
            <Link
              className={secondary}
              href={
                section === "listings" ? "/admin/manage/accounts?filter=CUSTOMERS" : "/admin/manage/listings"
              }
            >
              {section === "listings"
                ? "Choose owner to add listing"
                : "Choose listing to add " + (section === "services" ? "service" : "professional")}
            </Link>
          ) : undefined
        }
      />
      <form className="my-6 flex flex-wrap gap-2">
        <input
          key={q}
          type="search"
          className={field + " min-w-0 flex-1 basis-48"}
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder={"Search " + title.toLowerCase()}
          aria-label="Search"
        />
        <select key={filter} name="filter" aria-label="Filter" className={field} defaultValue={filter}>
          <option value="">All records</option>
          {filters.map((value) => (
            <option value={value} key={value}>
              {value.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <button className={buttonClass()}>
          <Search size={16} />
          Search
        </button>
        {(q || filter) && (
          <Link href={"/admin/manage/" + section} className={buttonClass({ variant: "ghost" })}>
            Clear
          </Link>
        )}
      </form>
      <div className="divide-y divide-line rounded-surface border border-line bg-surface shadow-1">
        {rows.length ? (
          rows.slice(0, size)
        ) : (
          <p className="p-10 text-center text-ink-soft">No matching records.</p>
        )}
      </div>
      <nav aria-label="Result pages" className="mt-5 flex items-center justify-end gap-4 text-sm">
        {page > 1 && (
          <Link className={secondary} href={link(page - 1)}>
            Previous
          </Link>
        )}
        Page {page}
        {rows.length > size && (
          <Link className={secondary} href={link(page + 1)}>
            Next
          </Link>
        )}
      </nav>
    </>
  );
}

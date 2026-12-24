import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { recordAudit } from "@/modules/audit/service";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { ManageButton } from "@/components/admin/manage-button";
import { formatLocalDateTime } from "@/lib/datetime";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { z } from "zod";

const sections = {
  accounts: [
    "Accounts",
    "Find customers by name, phone or email. Team and owner accounts are private. Suspension ends all active sessions.",
  ],
  listings: [
    "Businesses & home visits",
    "Review pending applications and manage listing status. Teams manage their own services and staff.",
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
    accounts: ["ACTIVE", "SUSPENDED"],
    listings: ["HOME", "SHOP", "APPROVED", "SUSPENDED", "PENDING_REVIEW"],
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
        isPlatformAdmin: false,
        memberships: { none: {} },
        ...(filter === "ACTIVE" || filter === "SUSPENDED" ? { status: filter } : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        status: true,
        _count: { select: { sessions: { where: { expiresAt: { gt: new Date() } } } } },
      },
    });
    for (const u of users) {
      const active = u.status === "ACTIVE";
      rows.push(
        <Row
          key={u.id}
          title={u.fullName}
          state={u.status}
          detail={["Customer", "•••• " + u.phone.slice(-4), u._count.sessions + " sessions"]
            .filter(Boolean)
            .join(" · ")}
        >
          {active && (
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
            <ManageButton label="End sessions" subject={u.fullName} values={{ action: "logout", id: u.id }} />
          )}
          <ManageButton
            label={active ? "Suspend" : "Restore"}
            danger={active}
            subject={u.fullName}
            values={{ action: "access", id: u.id, status: active ? "SUSPENDED" : "ACTIVE" }}
          />
        </Row>,
      );
    }
  } else if (section === "listings") {
    const businesses = await db.business.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ name: text }, { slug: text }] }),
        ...(filter === "HOME" || filter === "SHOP"
          ? { homeVisits: filter === "HOME" }
          : filter
            ? { verificationStatus: z.enum(["APPROVED", "SUSPENDED", "PENDING_REVIEW"]).parse(filter) }
            : {}),
      },
      select: {
        id: true,
        name: true,
        homeVisits: true,
        verificationStatus: true,
      },
    });
    for (const b of businesses)
      rows.push(
        <Row
          key={b.id}
          title={b.name}
          state={b.verificationStatus}
          detail={b.homeVisits ? "Home visits" : "At a business"}
        >
          <Link prefetch={false} className={secondary} href={"/admin/verification/" + b.id}>
            Review
          </Link>
        </Row>,
      );
  } else {
    const logs = await db.auditLog.findMany({
      ...paging,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      where: {
        ...(q && { OR: [{ action: text }, { actor: { fullName: text } }, { business: { name: text } }] }),
        actor: { isPlatformAdmin: true },
      },
      select: {
        id: true,
        action: true,
        createdAt: true,
        entityType: true,
        actor: { select: { fullName: true } },
        business: { select: { name: true } },
      },
    });
    for (const a of logs) {
      rows.push(
        <Row
          key={a.id}
          title={a.action}
          state={a.entityType}
          detail={[formatLocalDateTime(a.createdAt), a.actor?.fullName ?? "System", a.business?.name]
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
          ) : section === "listings" ? (
            <Link className={secondary} href="/admin/manage/accounts">
              Choose owner to add listing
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

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { NavLink } from "@/components/site-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { buttonClass } from "@/components/ui/button";

export function BrandMark({ className }: { className?: string }) {
  // Queue mark: three waiting rows, the last one ends in your turn.
  return (
    <svg
      viewBox="0 0 28 28"
      aria-hidden="true"
      className={className}
      role="img"
      focusable="false"
    >
      <rect width="28" height="28" rx="7" fill="var(--color-brand)" />
      <path
        d="M8.5 9.75h10.5"
        stroke="var(--color-ink-inverse)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <path
        d="M8.5 14h7"
        stroke="var(--color-ink-inverse)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <path
        d="M8.5 18.25h4"
        stroke="var(--color-ink-inverse)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle cx="17.25" cy="18.25" r="2" fill="var(--color-ink-inverse)" />
    </svg>
  );
}

export function BrandWordmark({ withAmharic = true }: { withAmharic?: boolean }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-title font-semibold tracking-[-0.02em] text-ink">Qetaro</span>
      {withAmharic ? (
        <span lang="am" className="text-ui font-medium text-ink-faint">
          ቀጠሮ
        </span>
      ) : null}
    </span>
  );
}

export async function SiteHeader() {
  const user = await getSessionUser();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="shell flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-control py-1"
            aria-label="Qetaro home"
          >
            <BrandMark className="size-7" />
            <BrandWordmark />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            <NavLink href="/">Find a business</NavLink>
            <NavLink href="/appointments">My appointments</NavLink>
            {user ? <NavLink href="/dashboard" matchPrefix>Dashboard</NavLink> : null}
            {user?.isPlatformAdmin ? (
              <NavLink href="/admin" matchPrefix>
                <ShieldCheck aria-hidden="true" className="size-3.5" />
                Admin
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-40 truncate text-ui text-ink-faint md:inline">
                {user.fullName}
              </span>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-control px-3 text-ui font-medium text-ink-soft hover:bg-sunken hover:text-ink"
              >
                Sign in
              </Link>
              <Link href="/register" className={buttonClass({ size: "sm" })}>
                Create account
              </Link>
            </>
          )}
        </div>
      </div>

      <nav
        aria-label="Main, compact"
        className="shell flex items-center gap-1 overflow-x-auto border-t border-line py-1.5 sm:hidden"
      >
        <NavLink href="/">Find a business</NavLink>
        <NavLink href="/appointments">Appointments</NavLink>
        {user ? <NavLink href="/dashboard" matchPrefix>Dashboard</NavLink> : null}
        {user?.isPlatformAdmin ? <NavLink href="/admin" matchPrefix>Admin</NavLink> : null}
      </nav>
    </header>
  );
}

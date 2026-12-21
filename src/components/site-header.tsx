import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { NavLink } from "@/components/site-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { buttonClass } from "@/components/ui/button";

export function BrandMark({ className }: { className?: string }) {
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
        d="M8.5 9.5h11M8.5 14h7.5M8.5 18.5h4.5"
        stroke="#FAF9F6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export async function SiteHeader() {
  const user = await getSessionUser();

  return (
    <header className="border-b border-line bg-paper">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-[6px] py-1 text-ink"
            aria-label="Qetaro home"
          >
            <BrandMark className="size-7" />
            <span className="text-[17px] font-semibold tracking-[-0.02em]">Qetaro</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-0.5 sm:flex">
            <NavLink href="/">Find a business</NavLink>
            <NavLink href="/appointments">My appointments</NavLink>
            {user ? <NavLink href="/dashboard">Dashboard</NavLink> : null}
            {user?.isPlatformAdmin ? (
              <NavLink href="/admin">
                <ShieldCheck aria-hidden="true" className="size-3.5" />
                Admin
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          {user ? (
            <>
              <span className="hidden max-w-40 truncate text-[13px] text-ink-faint md:inline">
                {user.fullName}
              </span>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-[6px] px-3 text-[13.5px] font-medium text-ink-soft hover:bg-sunken hover:text-ink"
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
        {user ? <NavLink href="/dashboard">Dashboard</NavLink> : null}
        {user?.isPlatformAdmin ? <NavLink href="/admin">Admin</NavLink> : null}
      </nav>
    </header>
  );
}

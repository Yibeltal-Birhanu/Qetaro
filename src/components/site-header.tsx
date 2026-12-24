import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { getSessionUser } from "@/lib/session";
import { NavLink } from "@/components/site-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { buttonClass } from "@/components/ui/button";

export function SiteHeader({ user, staff }: {
  user: Awaited<ReturnType<typeof getSessionUser>>;
  staff: boolean;
}) {
  const links = (
    <>
      {!staff && !user?.isPlatformAdmin && (
        <>
          <NavLink href="/">Find a business</NavLink>
          <NavLink href="/appointments">My appointments</NavLink>
          {user && <NavLink href="/favorites">Favorites</NavLink>}
        </>
      )}
      {staff && <NavLink href="/dashboard" matchPrefix>Dashboard</NavLink>}
      {user?.isPlatformAdmin && (
        <NavLink href="/admin" matchPrefix>
          <ShieldCheck aria-hidden="true" className="size-3.5" />
          Admin
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="shell flex min-h-16 flex-wrap items-center justify-between gap-x-1 gap-y-2 py-2">
        <div className="flex items-center gap-4">
          <Link
            href={user?.isPlatformAdmin ? "/admin" : staff ? "/dashboard" : "/"}
            className="flex items-center gap-2.5 rounded-control py-1"
            aria-label="TeraHub home"
          >
            <BrandLogo />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links}
          </nav>
        </div>

        <div className="ml-auto flex items-center gap-1">
          {!user && (
            <Link href="/business" className="mr-2 hidden text-sm font-medium text-brand hover:underline lg:inline">For businesses</Link>
          )}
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
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>

      <nav
        aria-label="Main, compact"
        className="shell flex items-center gap-1 overflow-x-auto border-t border-line py-1.5 md:hidden"
      >
        {links}
      </nav>
    </header>
  );
}

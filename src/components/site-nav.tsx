"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

export function NavLink({
  href,
  children,
  className,
  matchPrefix = false,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  matchPrefix?: boolean;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (matchPrefix && href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-9 items-center gap-2 rounded-[6px] px-2.5 text-[13.5px] font-medium transition-colors",
        active ? "text-ink" : "text-ink-soft hover:bg-sunken hover:text-ink",
        className,
      )}
    >
      {children}
      {active ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-2.5 -bottom-[13px] h-[2px] rounded-full bg-brand"
        />
      ) : null}
    </Link>
  );
}

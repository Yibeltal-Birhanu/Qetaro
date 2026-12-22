"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";
import { LoaderCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

export function NavigationProgress() {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle aria-label="Loading" className="size-4 shrink-0 animate-spin" /> : null;
}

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
        "inline-flex h-8 shrink-0 items-center gap-2 rounded-control px-2.5 text-ui font-medium transition-colors",
        active
          ? "bg-brand-soft text-brand-ink"
          : "text-ink-soft hover:bg-sunken hover:text-ink",
        className,
      )}
    >
      {children}
      <NavigationProgress />
    </Link>
  );
}

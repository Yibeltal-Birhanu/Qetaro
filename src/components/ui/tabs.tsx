"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

export interface TabItem {
  href: string;
  label: string;
  count?: number;
  exact?: boolean;
}

export function Tabs({
  items,
  ariaLabel,
  className,
}: {
  items: TabItem[];
  ariaLabel: string;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "flex gap-1 overflow-x-auto rounded-control border border-line bg-sunken p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-2 rounded-control px-3 text-ui font-medium transition-colors",
              active
                ? "bg-surface text-ink shadow-1"
                : "text-ink-soft hover:bg-surface/60 hover:text-ink",
            )}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "tabular rounded-full px-1.5 py-px text-micro font-semibold",
                  active ? "bg-brand-soft text-brand-ink" : "bg-surface text-ink-faint",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

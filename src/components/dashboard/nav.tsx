"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Settings2,
  Users,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/appointments", label: "Appointments", icon: ClipboardList },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3 },
  { href: "/dashboard/services", label: "Services", icon: Wrench },
  { href: "/dashboard/team", label: "Team", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
];

export function DashboardNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Business dashboard"
      className={cn(
        compact
          ? "flex gap-1 overflow-x-auto rounded-control border border-line bg-sunken p-1"
          : "space-y-0.5",
      )}
    >
      {ITEMS.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-control text-ui font-medium transition-colors",
              compact ? "h-8 shrink-0 px-3" : "h-9 w-full px-2.5",
              compact
                ? active
                  ? "bg-surface text-ink shadow-1"
                  : "text-ink-soft hover:bg-surface/60 hover:text-ink"
                : active
                  ? "bg-brand-soft text-brand-ink"
                  : "text-ink-soft hover:bg-sunken hover:text-ink",
            )}
          >
            <item.icon aria-hidden="true" className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

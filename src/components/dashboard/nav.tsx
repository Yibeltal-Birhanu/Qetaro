"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Images,
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  ListOrdered,
  CreditCard,
  Settings2,
  Users,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { businessTypes } from "@/lib/business-types";
import { supportsWalkInQueue, type BusinessCategory } from "@/modules/queue/rules";
import { NavigationProgress } from "@/components/site-nav";
import { cn } from "@/lib/ui";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/appointments", label: "Appointments", icon: ClipboardList },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3 },
  { href: "/dashboard/services", label: "Services", icon: Wrench },
  { href: "/dashboard/team", label: "Team", icon: Users },
  { href: "/dashboard/gallery", label: "Gallery", icon: Images },
  { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
];

export function DashboardNav({ category, billing, homeVisits, manage, personal }: { manage: boolean; personal: boolean; homeVisits: boolean; category: BusinessCategory; billing: boolean }) {
  const type = businessTypes[category];
  const visitLabels: Record<string, string> = {
    "/dashboard": "My day", "/dashboard/calendar": "Availability",
    "/dashboard/appointments": "Visit history", "/dashboard/team": "Work schedule",
    "/dashboard/services": "My services", "/dashboard/gallery": "Portfolio",
    "/dashboard/settings": "Profile & travel", "/dashboard/reports": "Visit reports",
  };
  const items = ITEMS.filter(({href}) => personal ? href === "/dashboard/appointments" : manage || ["/dashboard", "/dashboard/calendar", "/dashboard/appointments"].includes(href)).map((item) => {
    if (homeVisits) return { ...item, label: visitLabels[item.href] ?? item.label };
    if (item.href === "/dashboard/team") return { ...item, label: type.team };
    if (item.href === "/dashboard/services") return { ...item, label: type.services };
    return item;
  });
  if (!personal && !homeVisits && supportsWalkInQueue(category)) {
    items.splice(2, 0, { href: "/dashboard/queue", label: "Walk-ins", icon: ListOrdered });
  }
  if (billing) items.push({ href: "/business", label: "Subscription", icon: CreditCard });
  const pathname = usePathname();

  return (
    <nav
      aria-label={homeVisits ? "Home visits" : "Business dashboard"}
      className="flex gap-1 overflow-x-auto lg:flex-col"
    >
      {items.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            prefetch={item.href.endsWith("/services") || item.href.endsWith("/team") ? true : null}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-control text-ui font-medium transition-colors",
              "h-11 shrink-0 px-3 lg:w-full",
              active
                ? "bg-brand text-on-brand"
                : "text-ink-soft hover:bg-sunken hover:text-ink",
            )}
          >
            <item.icon aria-hidden="true" className="size-4 shrink-0" />
            {item.label}
            <NavigationProgress />
          </Link>
        );
      })}
    </nav>
  );
}

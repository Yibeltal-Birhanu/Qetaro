"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ListOrdered,
  Contact,
  Users,
  Store,
  CalendarDays,
  History,
  Wrench,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavigationProgress } from "@/components/site-nav";
import { cn } from "@/lib/ui";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/manage/accounts", label: "Accounts", icon: Users },
  { href: "/admin/manage/listings", label: "Businesses & visits", icon: Store },
  { href: "/admin/manage/professionals", label: "Professionals", icon: Contact },
  { href: "/admin/manage/services", label: "Services", icon: Wrench },
  { href: "/admin/manage/bookings", label: "Appointments", icon: CalendarDays },
  { href: "/admin/manage/queues", label: "Walk-ins", icon: ListOrdered },
  { href: "/admin/verification", label: "Verification", icon: ShieldCheck },
  { href: "/admin/billing", label: "Payments", icon: CreditCard },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/manage/activity", label: "Audit log", icon: History },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Platform administration" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-control text-ui font-medium transition-colors",
              "h-11 shrink-0 px-3 lg:w-full",
              active ? "bg-brand text-on-brand" : "text-ink-soft hover:bg-sunken hover:text-ink",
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

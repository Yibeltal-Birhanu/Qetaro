"use client";

import { useSessionNavigation } from "./auth/session-navigation";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Account forms and workspaces provide their own navigation.
export function AppChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  useSessionNavigation();
  const pathname = usePathname();
  const standalone =
    pathname === "/business" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  return (
    <>
      {standalone ? null : header}
      <main id="main" className="flex-1">
        {children}
      </main>
      {standalone ? null : footer}
    </>
  );
}

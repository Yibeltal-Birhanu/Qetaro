"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Public pages get the sticky top menu and footer. The dashboard and admin
 * workspaces are sidebar-only, so they render without site chrome. The header
 * and footer are server-rendered and passed in as props; this component only
 * decides where they appear.
 */
export function AppChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const workspace =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  return (
    <>
      {workspace ? null : header}
      <main id="main" className="flex-1">
        {children}
      </main>
      {workspace ? null : footer}
    </>
  );
}

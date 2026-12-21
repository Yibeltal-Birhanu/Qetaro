"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/client";
import { cn } from "@/lib/ui";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      await apiPost("/api/v1/auth/logout");
      router.push("/");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-[6px] px-2.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-60",
        className,
      )}
    >
      <LogOut aria-hidden="true" className="size-4" />
      {pending ? "Signing out" : "Sign out"}
    </button>
  );
}

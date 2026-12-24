"use client";

import { LogOut } from "lucide-react";
import { finishSessionChange } from "./session-navigation";
import { useState } from "react";
import { apiPost } from "@/lib/client";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/ui";

export function SignOutButton({ className }: { className?: string }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      await apiPost("/api/v1/auth/logout");
      finishSessionChange("/");
    } catch {
      toast.push({ tone: "danger", title: "Could not confirm sign out. Please try again." });
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-control px-2.5 text-ui font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-60",
        className,
      )}
    >
      <LogOut aria-hidden="true" className="size-4" />
      {pending ? "Signing out" : "Sign out"}
    </button>
  );
}

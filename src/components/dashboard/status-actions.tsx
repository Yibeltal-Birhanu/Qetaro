"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, Check, Play, UserCheck } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/ui";

type NextStatus = "ARRIVED" | "IN_SERVICE" | "COMPLETED" | "NO_SHOW" | "CANCELLED";

const FORWARD: Partial<
  Record<string, { to: NextStatus; label: string; icon: typeof Check }[]>
> = {
  CONFIRMED: [
    { to: "ARRIVED", label: "Arrived", icon: UserCheck },
    { to: "CANCELLED", label: "Cancel", icon: Ban },
  ],
  ARRIVED: [
    { to: "IN_SERVICE", label: "Start", icon: Play },
    { to: "NO_SHOW", label: "No show", icon: Ban },
  ],
  IN_SERVICE: [{ to: "COMPLETED", label: "Complete", icon: Check }],
};

export function StatusActions({
  appointmentId,
  status,
  variant = "compact",
}: {
  appointmentId: string;
  status: string;
  variant?: "compact" | "full";
}) {
  const router = useRouter();
  const [pending, setPending] = useState<NextStatus | null>(null);
  const [confirming, setConfirming] = useState<NextStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actions = FORWARD[status] ?? [];

  async function move(to: NextStatus) {
    setPending(to);
    setError(null);
    try {
      await apiPost(`/api/v1/business/appointments/${appointmentId}/transition`, { to });
      setConfirming(null);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The appointment could not be updated.",
      );
    } finally {
      setPending(null);
    }
  }

  if (actions.length === 0) {
    return <span className="text-[12px] text-ink-faint">No actions</span>;
  }

  return (
    <>
      <div className={cn("flex flex-wrap items-center gap-1", variant === "full" && "gap-2")}>
        {actions.map((action) => {
          const destructive = action.to === "CANCELLED" || action.to === "NO_SHOW";
          return (
            <button
              key={action.to}
              type="button"
              onClick={() => {
                if (destructive) {
                  setConfirming(action.to);
                } else {
                  void move(action.to);
                }
              }}
              disabled={pending !== null}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-50",
                variant === "full" ? "h-9" : "h-7.5 py-1",
                destructive
                  ? "border-transparent text-danger hover:bg-danger-soft"
                  : "border-line-strong bg-surface text-ink hover:border-brand hover:text-brand",
              )}
            >
              <action.icon aria-hidden="true" className="size-3.5" />
              {pending === action.to ? "Saving" : action.label}
            </button>
          );
        })}
      </div>

      <Dialog
        open={confirming !== null}
        onClose={() => (pending ? undefined : setConfirming(null))}
        title={confirming === "NO_SHOW" ? "Mark as no show?" : "Cancel this appointment?"}
        description="The time is released for other customers. This cannot be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)} disabled={pending !== null}>
              Keep appointment
            </Button>
            <Button
              variant="danger"
              loading={pending !== null}
              onClick={() => (confirming ? move(confirming) : undefined)}
            >
              {confirming === "NO_SHOW" ? "Mark no show" : "Cancel appointment"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <p className="text-[13.5px] leading-relaxed text-ink-soft">
            {confirming === "NO_SHOW"
              ? "The customer did not arrive. The slot will be freed and the visit recorded as a no show."
              : "The customer will need to book a new time. If they call, you can book them again from the calendar."}
          </p>
        </div>
      </Dialog>
    </>
  );
}

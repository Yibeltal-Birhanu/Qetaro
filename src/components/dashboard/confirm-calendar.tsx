"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";

export function ConfirmCalendarButton({ label = "Confirm calendar is current" }: { label?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await apiPost("/api/v1/business/calendar/review", {});
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "Could not update the calendar.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="secondary"
        onClick={confirm}
        loading={pending}
        leadingIcon={<CalendarCheck className="size-4" />}
      >
        {pending ? "Saving" : label}
      </Button>
      {error ? <p className="text-[11.5px] text-danger">{error}</p> : null}
    </div>
  );
}

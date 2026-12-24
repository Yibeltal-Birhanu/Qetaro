"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function VisitSettings({ paused, buffer }: { paused: boolean; buffer: number }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  return (
    <form
      className="space-y-4 rounded-surface border border-line bg-surface p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setBusy(true);
        try {
          await apiPost("/api/v1/visits", { paused: !data.has("open"), buffer: Number(data.get("buffer")) });
          router.refresh();
          toast.push({ title: "Availability saved", tone: "success" });
        } catch {
          toast.push({ title: "Could not save availability", tone: "danger" });
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-semibold">Availability</h2>
      <label className="flex items-center gap-2 text-sm">
        <input className="size-4 accent-brand" name="open" type="checkbox" defaultChecked={!paused} />
        Accept new bookings
      </label>
      <label className="block text-sm">
        Travel time in minutes
        <input
          className="mt-2 block w-full rounded-control border border-line-strong p-2"
          name="buffer"
          required
          type="number"
          min={0}
          max={240}
          defaultValue={buffer}
        />
      </label>
      <p className="text-xs text-ink-soft">
        Changes apply to new bookings. Existing visits stay on your calendar.
      </p>
      <Button loading={busy} type="submit" className="w-full">
        Save availability
      </Button>
    </form>
  );
}

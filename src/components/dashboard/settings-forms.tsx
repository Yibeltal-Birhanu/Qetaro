"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPatch, apiRequest, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { minutesToLabel } from "@/lib/datetime";

function useSaveState() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      await action();
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The changes could not be saved.",
      );
    } finally {
      setPending(false);
    }
  }

  return { pending, error, saved, run };
}

function SaveRow({
  pending,
  saved,
  label = "Save changes",
}: {
  pending: boolean;
  saved: boolean;
  label?: string;
}) {
  return (
    <div className="flex items-center justify-end gap-3 border-t border-line pt-3">
      {saved ? (
        <span className="text-xs font-medium text-success" role="status">
          Saved
        </span>
      ) : null}
      <Button type="submit" loading={pending} size="sm">
        {label}
      </Button>
    </div>
  );
}

export function ProfileForm({
  profile,
}: {
  profile: { homeVisits: boolean; name: string; description: string | null; phone: string; email: string | null };
}) {
  const { pending, error, saved, run } = useSaveState();

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          await apiPatch("/api/v1/business/profile", {
            name: String(data.get("name") ?? ""),
            description: String(data.get("description") ?? ""),
            phone: String(data.get("phone") ?? ""),
            email: String(data.get("email") ?? ""),
          });
        });
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Field id="business-name" label="Business name" required>
        <Input id="business-name" name="name" defaultValue={profile.name} required maxLength={160} />
      </Field>

      <Field id="business-description" label="Description" hint="Shown on your public page.">
        <Textarea
          id="business-description"
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={profile.description ?? ""}
          placeholder="What you do, who you serve, and anything a customer should know before visiting."
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="business-phone" label={profile.homeVisits ? "Private contact phone" : "Public phone"} required>
          <Input
            id="business-phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone}
            required
          />
        </Field>
        <Field id="business-email" label="Email" hint="Optional. Not shown publicly.">
          <Input id="business-email" name="email" type="email" defaultValue={profile.email ?? ""} />
        </Field>
      </div>

      <SaveRow pending={pending} saved={saved} />
    </form>
  );
}

export interface HoursRow {
  weekday: number;
  openMinute: number;
  closeMinute: number;
  isClosed: boolean;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function HoursForm({
  branchId,
  hours,
}: {
  branchId: string;
  hours: HoursRow[];
}) {
  const { pending, error, saved, run } = useSaveState();
  const [rows, setRows] = useState(() =>
    WEEKDAYS.map((name, weekday) => {
      const found = hours.find((hour) => hour.weekday === weekday);
      return {
        weekday,
        name,
        open: minutesToLabel(found?.openMinute ?? 540),
        close: minutesToLabel(found?.closeMinute ?? 1080),
        isClosed: found?.isClosed ?? false,
      };
    }),
  );

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await apiRequest("/api/v1/business/profile", {
            method: "PUT",
            json: {
              branchId,
              hours: rows.map((row) => ({
                weekday: row.weekday,
                open: row.open,
                close: row.close,
                isClosed: row.isClosed,
              })),
            },
          });
        });
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="divide-y divide-line">
        {rows.map((row, index) => (
          <div
            key={row.weekday}
            className="grid grid-cols-2 items-center gap-3 py-2 sm:grid-cols-[8rem_1fr_1fr_auto]"
          >
            <span className="text-ui font-medium text-ink">{row.name}</span>
            <Input
              aria-label={`${row.name} opening time`}
              type="time"
              className="h-9"
              value={row.open}
              disabled={row.isClosed}
              onChange={(event) => {
                const next = [...rows];
                next[index] = { ...row, open: event.target.value };
                setRows(next);
              }}
            />
            <Input
              aria-label={`${row.name} closing time`}
              type="time"
              className="h-9"
              value={row.close}
              disabled={row.isClosed}
              onChange={(event) => {
                const next = [...rows];
                next[index] = { ...row, close: event.target.value };
                setRows(next);
              }}
            />
            <Checkbox
              id={`closed-${row.weekday}`}
              label="Closed"
              checked={row.isClosed}
              onChange={(event) => {
                const next = [...rows];
                next[index] = { ...row, isClosed: event.target.checked };
                setRows(next);
              }}
            />
          </div>
        ))}
      </div>

      <p className="text-xs text-ink-faint">
        Opening hours cap availability. A provider can only be booked inside both the
        branch hours and their own schedule.
      </p>

      <SaveRow pending={pending} saved={saved} label="Save opening hours" />
    </form>
  );
}

export interface PolicyValues {
  minLeadTimeMinutes: number;
  bookingHorizonDays: number;
  cancellationCutoffMinutes: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  lateGraceMinutes: number;
  maxActiveAppointments: number;
  freshnessThresholdHours: number;
  bookingPaused: boolean;
  cancellationPolicyText: string | null;
}

export function PoliciesForm({ settings }: { settings: PolicyValues }) {
  const { pending, error, saved, run } = useSaveState();
  const [paused, setPaused] = useState(settings.bookingPaused);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          await apiPatch("/api/v1/business/settings", {
            minLeadTimeMinutes: Number(data.get("minLeadTimeMinutes")),
            bookingHorizonDays: Number(data.get("bookingHorizonDays")),
            cancellationCutoffMinutes: Number(data.get("cancellationCutoffMinutes")),
            slotIntervalMinutes: Number(data.get("slotIntervalMinutes")),
            bufferMinutes: Number(data.get("bufferMinutes")),
            lateGraceMinutes: Number(data.get("lateGraceMinutes")),
            maxActiveAppointments: Number(data.get("maxActiveAppointments")),
            freshnessThresholdHours: Number(data.get("freshnessThresholdHours")),
            bookingPaused: paused,
            cancellationPolicyText: String(data.get("cancellationPolicyText") ?? ""),
          });
        });
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="min-lead"
          label="Minimum notice (minutes)"
          hint="How soon before a start a customer can book."
        >
          <Input
            id="min-lead"
            name="minLeadTimeMinutes"
            type="number"
            min={0}
            max={10080}
            defaultValue={settings.minLeadTimeMinutes}
          />
        </Field>
        <Field id="horizon" label="Booking horizon (days)">
          <Input
            id="horizon"
            name="bookingHorizonDays"
            type="number"
            min={1}
            max={365}
            defaultValue={settings.bookingHorizonDays}
          />
        </Field>
        <Field
          id="cancel-cutoff"
          label="Cancellation cutoff (minutes)"
          hint="Online cancel and reschedule close this long before the visit."
        >
          <Input
            id="cancel-cutoff"
            name="cancellationCutoffMinutes"
            type="number"
            min={0}
            max={10080}
            defaultValue={settings.cancellationCutoffMinutes}
          />
        </Field>
        <Field id="interval" label="Slot interval (minutes)" hint="How slots are spaced, for example 15.">
          <Input
            id="interval"
            name="slotIntervalMinutes"
            type="number"
            min={5}
            max={120}
            defaultValue={settings.slotIntervalMinutes}
          />
        </Field>
        <Field id="buffer" label="Buffer between visits (minutes)">
          <Input
            id="buffer"
            name="bufferMinutes"
            type="number"
            min={0}
            max={240}
            defaultValue={settings.bufferMinutes}
          />
        </Field>
        <Field id="grace" label="Late arrival grace (minutes)">
          <Input
            id="grace"
            name="lateGraceMinutes"
            type="number"
            min={0}
            max={240}
            defaultValue={settings.lateGraceMinutes}
          />
        </Field>
        <Field
          id="max-active"
          label="Maximum upcoming bookings per customer"
          hint="Use 0 for no limit."
        >
          <Input
            id="max-active"
            name="maxActiveAppointments"
            type="number"
            min={0}
            max={20}
            defaultValue={settings.maxActiveAppointments}
          />
        </Field>
        <Field
          id="freshness"
          label="Calendar review window (hours)"
          hint="After this, new online bookings pause until the calendar is confirmed."
        >
          <Input
            id="freshness"
            name="freshnessThresholdHours"
            type="number"
            min={1}
            max={336}
            defaultValue={settings.freshnessThresholdHours}
          />
        </Field>
      </div>

      <Field id="policy-text" label="Cancellation policy" hint="Optional. Shown to customers before they book.">
        <Textarea
          id="policy-text"
          name="cancellationPolicyText"
          rows={3}
          maxLength={1000}
          defaultValue={settings.cancellationPolicyText ?? ""}
          placeholder="Please cancel at least two hours before your appointment so the time can be offered to someone else."
        />
      </Field>

      <div className="rounded-surface border border-line bg-paper px-3.5 py-3">
        <Checkbox
          id="booking-paused"
          label="Pause online booking"
          description="Existing appointments are kept. Customers see a message to call the branch instead."
          checked={paused}
          onChange={(event) => setPaused(event.target.checked)}
        />
      </div>

      <SaveRow pending={pending} saved={saved} label="Save policies" />
    </form>
  );
}

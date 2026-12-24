"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarPlus, Clock, Trash2 } from "lucide-react";
import { fromZonedTime } from "date-fns-tz";
import { apiDelete, apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { formatDuration, formatMoney } from "@/lib/datetime";

export interface CalendarProviderOption {
  id: string;
  displayName: string;
  serviceIds: string[];
}

export interface CalendarServiceOption {
  id: string;
  name: string;
  durationMinutes: number;
  price: string | null;
  currency: string;
}

function toIso(dateKey: string, time: string, timezone: string): string | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  return fromZonedTime(`${dateKey}T${time}:00`, timezone).toISOString();
}

export function NewBookingDialog({
  homeVisits,
  dateKey,
  timezone,
  providers,
  services,
}: {
  homeVisits: boolean;
  dateKey: string;
  timezone: string;
  providers: CalendarProviderOption[];
  services: CalendarServiceOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const [serviceId, setServiceId] = useState("");
  const [time, setTime] = useState("09:00");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const provider = providers.find((item) => item.id === providerId);
  const eligible = useMemo(
    () =>
      provider
        ? services.filter((service) => provider.serviceIds.includes(service.id))
        : [],
    [provider, services],
  );
  const service = eligible.find((item) => item.id === serviceId) ?? eligible[0];

  function reset() {
    setProviderId(providers[0]?.id ?? "");
    setServiceId("");
    setTime("09:00");
    setPhone("");
    setNote("");
    setError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!provider || !service) {
      setError("Choose a provider and service first.");
      return;
    }
    if (homeVisits && !note.trim()) {
      setError("Enter the customer’s home visit address.");
      return;
    }
    const startsAt = toIso(dateKey, time, timezone);
    if (!startsAt) {
      setError("Enter a start time such as 09:30.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiPost("/api/v1/business/appointments", {
        providerId: provider.id,
        serviceId: service.id,
        customerPhone: phone,
        startsAt,
        ...(homeVisits ? { visitAddress: note } : { customerNote: note }),
      });
      setOpen(false);
      reset();
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The booking could not be created.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} leadingIcon={<CalendarPlus className="size-4" />}>
        Add booking
      </Button>
      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Add a booking"
        description="Staff bookings use the same availability rules, but can be made inside the public lead time."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Close
            </Button>
            <Button type="submit" form="staff-booking-form" loading={pending}>
              Book appointment
            </Button>
          </>
        }
      >
        <form id="staff-booking-form" onSubmit={submit} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="provider" label="Provider" required>
              {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
              <Select
                id="provider"
                value={providerId}
                onChange={(event) => {
                  setProviderId(event.target.value);
                  setServiceId("");
                }}
              >
                {providers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.displayName}
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="time" label="Start time" required hint="East Africa Time">
              <Input
                id="time"
                type="time"
                step={300}
                value={time}
                onChange={(event) => setTime(event.target.value)}
                required
              />
            </Field>
          </div>

          <Field id="service" label="Service" required>
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select
              id="service"
              value={service?.id ?? ""}
              onChange={(event) => setServiceId(event.target.value)}
              required
            >
              {eligible.length === 0 ? (
                <option value="">No services assigned to this provider</option>
              ) : null}
              {eligible.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {formatDuration(item.durationMinutes)} ·{" "}
                  {formatMoney(item.price, item.currency)}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id="customer-phone"
            label="Customer mobile number"
            required
            hint="The customer must already have a TeraHub account."
          >
            <Input
              id="customer-phone"
              type="tel"
              inputMode="tel"
              placeholder="0912 345 678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
          </Field>

          <Field id="staff-note" label={homeVisits ? "Visit address" : "Note"} hint={homeVisits ? "Include a landmark. Visible to the customer and team." : "Optional. Visible to the team only."}>
            <Textarea
              id="staff-note"
              required={homeVisits}
              rows={2}
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}

export function BlockTimeDialog({
  dateKey,
  timezone,
  providers,
}: {
  dateKey: string;
  timezone: string;
  providers: { id: string; displayName: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const [start, setStart] = useState("12:00");
  const [end, setEnd] = useState("13:00");
  const [reason, setReason] = useState("BREAK");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const startsAt = toIso(dateKey, start, timezone);
    const endsAt = toIso(dateKey, end, timezone);
    if (!startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) {
      setError("The end time must be after the start time.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiPost(`/api/v1/business/providers/${providerId}/blocks`, {
        startsAt,
        endsAt,
        reason,
        note,
      });
      setOpen(false);
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The block could not be saved.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
        leadingIcon={<Clock className="size-4" />}
      >
        Block time
      </Button>
      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Block provider time"
        description="Blocked time is removed from online availability straight away."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Close
            </Button>
            <Button type="submit" form="block-time-form" loading={pending}>
              Block time
            </Button>
          </>
        }
      >
        <form id="block-time-form" onSubmit={submit} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <Field id="block-provider" label="Provider" required>
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select
              id="block-provider"
              value={providerId}
              onChange={(event) => setProviderId(event.target.value)}
            >
              {providers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.displayName}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="block-start" label="From" required>
              <Input
                id="block-start"
                type="time"
                step={300}
                value={start}
                onChange={(event) => setStart(event.target.value)}
                required
              />
            </Field>
            <Field id="block-end" label="To" required>
              <Input
                id="block-end"
                type="time"
                step={300}
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                required
              />
            </Field>
          </div>

          <Field id="block-reason" label="Reason" required>
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select
              id="block-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option value="BREAK">Break</option>
              <option value="EXTERNAL_APPOINTMENT">External appointment</option>
              <option value="LEAVE">Leave</option>
              <option value="MEETING">Meeting</option>
              <option value="OTHER">Other</option>
            </Select>
          </Field>

          <Field id="block-note" label="Note" hint="Optional. Shown on the calendar.">
            <Input
              id="block-note"
              maxLength={400}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="For example, hospital rounds"
            />
          </Field>

          <p className="text-xs leading-relaxed text-ink-faint">
            Blocks cannot overlap an existing booking. Move the booking first if the time
            is already taken.
          </p>
        </form>
      </Dialog>
    </>
  );
}

export function RemoveBlockButton({ blockId }: { blockId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await apiDelete(`/api/v1/business/blocks/${blockId}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The block could not be removed.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        aria-label="Remove this time block"
        className="inline-flex items-center gap-1 rounded-control px-1 py-0.5 text-micro font-medium text-ink-faint hover:bg-danger-soft hover:text-danger disabled:opacity-50"
      >
        <Trash2 aria-hidden="true" className="size-3" />
        {pending ? "Removing" : "Remove"}
      </button>
      {error ? <span className="text-micro text-danger">{error}</span> : null}
    </span>
  );
}

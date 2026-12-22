"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { addDaysToDateKey, formatLongDate } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/ui";

export function CancelAppointmentButton({
  appointmentId,
  reference,
  paid,
}: {
  paid?: boolean;
  appointmentId: string;
  reference: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      await apiPost(`/api/v1/appointments/${appointmentId}/cancel`, {});
      setOpen(false);
      toast.push({
        title: "Appointment cancelled",
        description: `Reference ${reference} was released.`,
        tone: "success",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The appointment could not be cancelled. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex h-8 items-center rounded-control px-2.5 text-xs font-medium text-danger hover:bg-danger-soft"
      >
        Cancel
      </button>
      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Cancel this appointment?"
        description={`Reference ${reference}. This cannot be undone.${paid ? " Your deposit will go to manual refund review." : ""}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Keep booking
            </Button>
            <Button variant="danger" onClick={cancel} loading={pending}>
              Cancel appointment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <p className="text-ui leading-relaxed text-ink-soft">
            The time will be released for other patients. If your plans change again,
            you can book a new time straight away.
          </p>
        </div>
      </Dialog>
    </>
  );
}

export function RescheduleButton({
  appointmentId,
  providerId,
  serviceId,
  timezone,
  initialDateKey,
  currentLabel,
}: {
  appointmentId: string;
  providerId: string;
  serviceId: string;
  timezone: string;
  initialDateKey: string;
  currentLabel: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [dateKey, setDateKey] = useState(initialDateKey);
  const [slots, setSlots] = useState<{ startsAt: string; timeLabel: string }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const days = Array.from({ length: 14 }, (_, index) => addDaysToDateKey(initialDateKey, index));

  async function loadSlots(key: string) {
    setLoading(true);
    setSlots(null);
    setSelected(null);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/providers/${providerId}/availability?serviceId=${serviceId}&date=${key}`,
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? "Availability could not load.");
      }
      setSlots(payload.slots as { startsAt: string; timeLabel: string }[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Availability could not load.");
    } finally {
      setLoading(false);
    }
  }

  function openDialog() {
    setOpen(true);
    setDateKey(initialDateKey);
    void loadSlots(initialDateKey);
  }

  async function submit() {
    if (!selected) return;
    setPending(true);
    setError(null);
    try {
      await apiPost(`/api/v1/appointments/${appointmentId}/reschedule`, {
        startsAt: selected,
      });
      setOpen(false);
      toast.push({
        title: "Appointment moved",
        description: "The new time is confirmed immediately.",
        tone: "success",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The appointment could not be moved. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="inline-flex h-8 items-center gap-1 rounded-control px-2.5 text-xs font-medium text-ink-soft hover:bg-sunken hover:text-ink"
      >
        <CalendarClock aria-hidden="true" className="size-3.5" />
        Change time
      </button>
      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Move this appointment"
        description={`Currently ${currentLabel}. Choosing a new time releases the old one.`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Keep current time
            </Button>
            <Button onClick={submit} loading={pending} disabled={!selected}>
              Move appointment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {days.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === dateKey}
                onClick={() => {
                  setDateKey(key);
                  void loadSlots(key);
                }}
                className={cn(
                  "shrink-0 rounded-control border px-3 py-1.5 text-xs font-medium transition-colors",
                  key === dateKey
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line bg-surface text-ink-soft hover:border-line-strong",
                )}
              >
                {formatLongDate(key, timezone).replace(/,.*/, "")} {key.slice(8)}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="flex items-center gap-2 py-6 text-ui text-ink-faint">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Checking free times
            </p>
          ) : slots && slots.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((slot) => (
                <button
                  key={slot.startsAt}
                  type="button"
                  aria-pressed={selected === slot.startsAt}
                  onClick={() => setSelected(slot.startsAt)}
                  className={cn(
                    "tabular h-9 rounded-control border text-ui font-medium",
                    selected === slot.startsAt
                      ? "border-brand bg-brand text-on-brand"
                      : "border-line-strong bg-surface text-ink hover:border-brand hover:text-brand",
                  )}
                >
                  {slot.timeLabel}
                </button>
              ))}
            </div>
          ) : slots ? (
            <p className="rounded-surface border border-dashed border-line-strong px-4 py-6 text-center text-ui text-ink-faint">
              No free times on this day. Choose another date.
            </p>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}

export function CheckPayment({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function check() {
    setPending(true);
    try {
      const payment = await apiPost<{ status: string }>("/api/v1/customer/deposits", { id });
      setMessage(payment.status === "PENDING" ? "Waiting for confirmation from Chapa." : "");
      router.refresh();
    } catch {
      setMessage("Payment not verified yet. If you paid, check again before starting another payment.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Button size="sm" variant="secondary" loading={pending} onClick={check}>Check payment</Button>
      <span role="status" className="text-sm">{message}</span>
    </>
  );
}

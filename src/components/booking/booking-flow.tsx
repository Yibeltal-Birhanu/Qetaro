"use client";
import Image from "next/image";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  Clock,
  Loader2,
  LockKeyhole,
  MapPin,
  RotateCcw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiPost, ApiRequestError } from "@/lib/client";
import {
  addDaysToDateKey,
  formatDuration,
  formatLongDate,
  formatMoney,
} from "@/lib/datetime";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, DefinitionList } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/field";
import { cn } from "@/lib/ui";

export interface BookingService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string | null;
  currency: string;
  providerIds: string[];
}

export interface BookingProvider {
  photoId?: string | null;
  id: string;
  displayName: string;
  title: string | null;
  specialty: string | null;
}

interface AvailabilityResponse {
  dateKey: string;
  timezone: string;
  slots: { startsAt: string; endsAt: string; timeLabel: string }[];
  reason: string | null;
  bookingPaused: boolean;
  freshness: "FRESH" | "REVIEW_DUE" | "STALE";
}

type Step = 1 | 2 | 3 | 4;

const STEPS: { id: Step; label: string }[] = [
  { id: 1, label: "Service" },
  { id: 2, label: "Provider" },
  { id: 3, label: "Time" },
  { id: 4, label: "Confirm" },
];

function weekdayShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)),
  );
}

function dayNumber(dateKey: string): string {
  return dateKey.slice(8, 10).replace(/^0/, "");
}

function monthShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)),
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function reasonMessage(reason: string | null): string {
  switch (reason) {
    case "PAUSED":
      return "This business has paused online booking. Call the branch to arrange a time.";
    case "STALE_CALENDAR":
      return "The calendar has not been reviewed today, so online booking is closed for now.";
    case "NO_PROVIDER_SCHEDULE":
      return "This provider is not working on that day. Try another date.";
    case "NO_BUSINESS_HOURS":
      return "The branch is closed on that day.";
    case "PAST_DATE":
      return "That date has passed.";
    case "NO_FREE_SLOTS":
      return "Every time on that day is taken. Try another date.";
    default:
      return "No times are available on that day.";
  }
}

function groupSlots(slots: { startsAt: string; endsAt: string; timeLabel: string }[]) {
  const groups: { label: string; slots: typeof slots }[] = [
    { label: "Morning", slots: [] },
    { label: "Afternoon", slots: [] },
    { label: "Evening", slots: [] },
  ];
  for (const slot of slots) {
    const hour = Number(slot.timeLabel.slice(0, 2));
    if (hour < 12) groups[0]?.slots.push(slot);
    else if (hour < 17) groups[1]?.slots.push(slot);
    else groups[2]?.slots.push(slot);
  }
  return groups.filter((group) => group.slots.length > 0);
}

interface BookingResult {
  deposit?: { checkoutUrl: string | null };
  appointmentId: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
}

export function BookingFlow({
  homeVisits, preferredProvider,
  demoPayments,
  business,
  branch,
  services,
  providers,
  initialServiceId,
  initialDateKey,
  user,
}: {
  homeVisits: boolean; preferredProvider?: string;
  demoPayments: boolean;
  business: { name: string; slug: string; category: string };
  branch: { id: string; name: string; address: string; area: string | null; timezone: string };
  services: BookingService[];
  providers: BookingProvider[];
  initialServiceId: string;
  initialDateKey: string;
  user: { fullName: string; phone: string } | null;
}) {
  const [step, setStep] = useState<Step>(1);
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [providerId, setProviderId] = useState(preferredProvider && services.find(s => s.id === initialServiceId)?.providerIds.includes(preferredProvider) ? preferredProvider : "");
  const [dateKey, setDateKey] = useState(initialDateKey);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [slots, setSlots] = useState<AvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [addressMissing, setAddressMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingResult | null>(null);

  const idempotencyKey = useRef<string>(newKey());
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const dateStrip = useMemo(
    () => Array.from({ length: 14 }, (_, index) => addDaysToDateKey(initialDateKey, index)),
    [initialDateKey],
  );

  const service = services.find((item) => item.id === serviceId) ?? services[0];
  const priced = service?.price != null && service.currency === "ETB";
  const cents = Math.round(Number(service?.price ?? 0) * 100);
  const due = (Math.ceil(cents / 2) / 100).toFixed(2);
  const balance = (Math.floor(cents / 2) / 100).toFixed(2);
  const returnPath = "/b/" + business.slug + "/book?" + new URLSearchParams({
    branch: branch.id, service: serviceId, provider: providerId, time: selectedSlot ?? "", date: dateKey,
  });
  const eligibleProviders = useMemo(
    () =>
      service
        ? providers.filter((provider) => service.providerIds.includes(provider.id))
        : providers,
    [providers, service],
  );
  const restored = useRef(false);
  useEffect(() => {
    if (!user || restored.current) return;
    restored.current = true;
    const query = new URLSearchParams(window.location.search);
    const id = query.get("provider");
    const time = query.get("time");
    const date = query.get("date");
    if (id && time && date && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        dateStrip.includes(date) && eligibleProviders.some((person) => person.id === id) && Date.parse(time) > Date.now()) {
      setProviderId(id);
      setSelectedSlot(time);
      setDateKey(date);
      setStep(4);
    }
  }, [user, eligibleProviders, dateStrip]);
  const provider = eligibleProviders.find((item) => item.id === providerId);

  useEffect(() => {
    if (step !== 3 || !providerId || !serviceId) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    setSlots(null);
    setSelectedSlot(null);

    fetch(
      `/api/v1/providers/${providerId}/availability?serviceId=${serviceId}&date=${dateKey}`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error?.message ?? "Availability could not load.");
        }
        setSlots(payload as AvailabilityResponse);
      })
      .catch((error) => {
        if (error?.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Availability could not load.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [step, providerId, serviceId, dateKey]);

  useEffect(() => {
    if (step > 3) return;
    stepHeading.current?.focus({ preventScroll: true });
  }, [step]);

  const goTo = useCallback((next: Step) => {
    setSubmitError(null);
    setStep(next);
    if (next !== 4) {
      idempotencyKey.current = newKey();
      setResult(null);
    }
  }, []);

  function chooseService(id: string) {
    setServiceId(id);
    setProviderId(preferredProvider && services.find(s => s.id === id)?.providerIds.includes(preferredProvider) ? preferredProvider : "");
    setSelectedSlot(null);
  }

  async function confirm() {
    if (!service || !provider || !selectedSlot) return;
    if (homeVisits && !note.trim()) {
      setAddressMissing(true);
      document.getElementById("customer-note")?.focus();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const booking = await apiPost<BookingResult>("/api/v1/appointments", {
        branchId: branch.id,
        providerId: provider.id,
        serviceId: service.id,
        startsAt: selectedSlot,
        expectedTotal: service.price,
        demoPayment: demoPayments && cents > 0,
        idempotencyKey: idempotencyKey.current,
        ...(homeVisits ? { visitAddress: note.trim() } : { customerNote: note.trim() || undefined }),
      });
      if (booking.deposit) {
        window.location.assign(booking.deposit.checkoutUrl ?? "/appointments");
        return;
      }
      setResult(booking);
      setStep(4);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setSubmitError(error.message);
        if (error.code === "slot_unavailable" || error.code === "state_conflict") {
          idempotencyKey.current = newKey();
          if (error.code === "slot_unavailable") {
            setSelectedSlot(null);
            setStep(3);
          }
        }
      } else {
        setSubmitError("The booking could not be completed. Check your connection and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    setResult(null);
    setStep(1);
    setSelectedSlot(null);
    setSlots(null);
    setNote("");
    setProviderId("");
    idempotencyKey.current = newKey();
  }

  if (result) {
    const start = new Date(result.startsAt);
    return (
      <div className="mx-auto max-w-xl">
        <Card className="overflow-hidden">
          <div className="border-b border-line bg-brand-soft px-6 py-8 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-brand/25 bg-surface text-brand">
              <Check aria-hidden="true" className="size-5" />
            </span>
            <h1 className="display mt-3 text-3xl text-brand-ink">You are booked</h1>
            <p className="mt-1 text-ui text-brand-ink/85">
              {business.name} is expecting you. {demoPayments && cents > 0 && "Test payment confirmed. No money was collected."}
            </p>
          </div>
          <div className="px-6 py-5">
            <p className="eyebrow">Reference</p>
            <p className="tabular mt-1 text-xl font-semibold tracking-[0.06em] text-ink">
              {result.reference}
            </p>
            <DefinitionList
              className="mt-4"
              items={[
                {
                  term: "When",
                  detail: `${formatLongDate(
                    dateKey,
                    branch.timezone,
                  )} at ${new Intl.DateTimeFormat("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: branch.timezone,
                    hour12: false,
                  }).format(start)}`,
                },
                { term: "Service", detail: service?.name ?? "" },
                { term: "Provider", detail: provider?.displayName ?? "" },
                { term: "Where", detail: `${branch.name}, ${branch.address}` },
              ]}
            />
            <p className="mt-3 text-xs text-ink-faint">
              Keep the reference handy. You can cancel or change this booking from My
              appointments.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/appointments" className={buttonClass({ className: "flex-1" })}>
                My appointments
              </Link>
              <Button variant="secondary" onClick={startOver} leadingIcon={<RotateCcw className="size-4" />}>
                Book another
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-8">
        <ol className="mb-6 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Booking steps">
          {STEPS.map((item, index) => {
            const state = step === item.id ? "current" : step > item.id ? "done" : "todo";
            return (
              <li key={item.id} className="flex shrink-0 items-center gap-2">
                <span
                  aria-current={state === "current" ? "step" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                    state === "current"
                      ? "border-brand bg-brand text-on-brand"
                      : state === "done"
                        ? "border-brand/30 bg-brand-soft text-brand-ink"
                        : "border-line bg-surface text-ink-faint",
                  )}
                >
                  {state === "done" ? (
                    <Check aria-hidden="true" className="size-3" />
                  ) : (
                    <span className="tabular">{item.id}</span>
                  )}
                  {item.label}
                </span>
                {index < STEPS.length - 1 ? (
                  <span aria-hidden="true" className="h-px w-4 bg-line-strong" />
                ) : null}
              </li>
            );
          })}
        </ol>

        <h2
          ref={stepHeading}
          tabIndex={-1}
          className="display text-2xl text-ink outline-none sm:text-3xl"
        >
          {step === 1
            ? "What do you need?"
            : step === 2
              ? "Who would you like to see?"
              : step === 3
                ? "Choose a time"
                : "Check and confirm"}
        </h2>
        <p className="mt-1 text-ui text-ink-soft">
          {step === 1
            ? "Pick one service. You can book another appointment afterwards."
            : step === 2
              ? "Only providers who offer this service are shown."
              : step === 3
                ? `Free times at ${branch.name}, shown in East Africa Time.`
                : "Check your details before booking."}
        </p>

        <div className="mt-5">
          {step === 1 ? (
            <div className="space-y-2.5">
              {services.map((item) => {
                const selected = item.id === service?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => chooseService(item.id)}
                    className={cn(
                      "flex w-full items-start justify-between gap-4 rounded-surface border p-4 text-left transition-colors",
                      selected
                        ? "border-brand bg-brand-soft/50 ring-1 ring-brand"
                        : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">
                        {item.name}
                      </span>
                      {item.price == null && <span className="block text-xs text-ink-soft">Call the branch for a price.</span>}
                      {item.description ? (
                        <span className="mt-0.5 block text-ui text-ink-soft">
                          {item.description}
                        </span>
                      ) : null}
                      <span className="tabular mt-1.5 flex items-center gap-2 text-xs text-ink-faint">
                        <Clock aria-hidden="true" className="size-3" />
                        {formatDuration(item.durationMinutes)}
                        <span aria-hidden="true">·</span>
                        {item.providerIds.length}{" "}
                        {item.providerIds.length === 1 ? "provider" : "providers"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="tabular block text-sm font-semibold text-ink">
                        {formatMoney(item.price, item.currency)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-2 inline-flex size-4 items-center justify-center rounded-full border",
                          selected ? "border-brand bg-brand text-on-brand" : "border-line-strong",
                        )}
                      >
                        {selected ? <Check className="size-2.5" /> : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {step === 2 ? (
            eligibleProviders.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No provider offers this service yet"
                description="Choose a different service, or call the branch and ask who can help."
                action={
                  <Button variant="secondary" size="sm" onClick={() => goTo(1)}>
                    Back to services
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {eligibleProviders.map((item) => {
                  const selected = item.id === providerId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setProviderId(item.id);
                        setSelectedSlot(null);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-surface border p-3.5 text-left transition-colors",
                        selected
                          ? "border-brand bg-brand-soft/50 ring-1 ring-brand"
                          : "border-line bg-surface hover:border-line-strong",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ui font-semibold text-ink-soft"
                      >
                        {item.photoId ? <Image unoptimized width={40} height={40} alt="" src={"/api/v1/photos/" + item.photoId} className="size-full rounded-full object-cover" /> : initials(item.displayName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">
                          {item.displayName}
                        </span>
                        <span className="block truncate text-xs text-ink-faint">
                          {item.specialty ?? item.title ?? "Provider"}
                        </span>
                      </span>
                      {selected ? (
                        <Check aria-hidden="true" className="size-4 shrink-0 text-brand" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )
          ) : null}

          {step === 3 ? (
            <div>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2">
                {dateStrip.map((key) => {
                  const selected = key === dateKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDateKey(key)}
                      className={cn(
                        "flex w-14 shrink-0 flex-col items-center rounded-surface border py-2 transition-colors",
                        selected
                          ? "border-brand bg-brand text-on-brand"
                          : "border-line bg-surface text-ink-soft hover:border-line-strong",
                      )}
                    >
                      <span
                        className={cn(
                          "text-micro font-semibold uppercase tracking-wide",
                          selected ? "text-on-brand/90" : "text-ink-faint",
                        )}
                      >
                        {weekdayShort(key)}
                      </span>
                      <span className="tabular text-title font-semibold leading-tight">
                        {dayNumber(key)}
                      </span>
                      <span
                        className={cn(
                          "text-micro",
                          selected ? "text-on-brand/90" : "text-ink-faint",
                        )}
                      >
                        {monthShort(key)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 min-h-40">
                {loading ? (
                  <div className="space-y-5" aria-live="polite" aria-busy="true">
                    <p className="flex items-center gap-2 text-ui text-ink-faint">
                      <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                      Checking the calendar
                    </p>
                    {[0, 1].map((group) => (
                      <div key={group}>
                        <div className="mb-2 h-3 w-20 animate-pulse rounded-control bg-sunken" />
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {Array.from({ length: 8 }).map((_, index) => (
                            <div
                              key={index}
                              className="h-10 animate-pulse rounded-control border border-line bg-sunken"
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : loadError ? (
                  <Alert tone="danger" title="Could not load times">
                    {loadError}
                  </Alert>
                ) : slots && slots.slots.length > 0 ? (
                  <div className="space-y-5">
                    {groupSlots(slots.slots).map((group) => (
                      <div key={group.label}>
                        <p className="eyebrow mb-2">{group.label}</p>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {group.slots.map((slot) => {
                            const selected = selectedSlot === slot.startsAt;
                            return (
                              <button
                                key={slot.startsAt}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setSelectedSlot(slot.startsAt)}
                                className={cn(
                                  "tabular h-10 rounded-control border text-ui font-medium transition-colors",
                                  selected
                                    ? "border-brand bg-brand text-on-brand"
                                    : "border-line-strong bg-surface text-ink hover:border-brand hover:text-brand",
                                )}
                              >
                                {slot.timeLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {slots.freshness === "REVIEW_DUE" ? (
                      <p className="text-xs text-ink-faint">
                        This calendar is due for a review. If a time is taken elsewhere,
                        the branch will contact you.
                      </p>
                    ) : null}
                  </div>
                ) : slots ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="No free times that day"
                    description={reasonMessage(slots.reason)}
                    action={
                      <Button variant="secondary" size="sm" onClick={() => setDateKey(addDaysToDateKey(dateKey, 1))}>
                        Try the next day
                      </Button>
                    }
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              {!user ? (
                <Alert
                  tone="info"
                  title="Sign in to confirm"
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/login?next=${encodeURIComponent(
                          returnPath,
                        )}`}
                        className={buttonClass({ size: "sm" })}
                      >
                        Sign in
                      </Link>
                      <Link
                        href={`/register?next=${encodeURIComponent(
                          returnPath,
                        )}`}
                        className={buttonClass({ variant: "secondary", size: "sm" })}
                      >
                        Create account
                      </Link>
                    </div>
                  }
                >
                  {homeVisits ? "Sign in to enter your address and confirm the visit." : "Sign in to finish your booking."}
                </Alert>
              ) : (
                <div className="flex items-center gap-2 rounded-surface border border-line bg-surface px-3.5 py-2.5 text-ui text-ink-soft">
                  <LockKeyhole aria-hidden="true" className="size-3.5 text-ink-faint" />
                  Booking as <strong className="font-semibold text-ink">{user.fullName}</strong>
                </div>
              )}

              {(user || !homeVisits) && <div>
                <label
                  htmlFor="customer-note"
                  className="block text-ui font-medium text-ink"
                >
                  {homeVisits ? "Home visit address · Shared with your booked team" : "Note for the branch (optional)"}
                </label>
                <Textarea
                  id="customer-note"
                  value={note}
                  required={homeVisits}
                  aria-invalid={addressMissing}
                  aria-describedby={addressMissing ? "address-error" : undefined}
                  onChange={(event) => {
                    setNote(event.target.value);
                    if (event.target.value.trim()) setAddressMissing(false);
                  }}
                  maxLength={300}
                  rows={3}
                  placeholder={homeVisits ? "Area, house number or landmark" : "Anything they should know before you arrive"}
                  className="mt-1.5"
                />
                {addressMissing && <p id="address-error" role="alert" className="mt-1 text-sm text-danger">Enter your area or a nearby landmark.</p>}
                <p className="tabular mt-1 text-micro text-ink-faint">{note.length}/300</p>
              </div>}

              {submitError ? (
                <Alert tone="danger" title="Booking not completed">
                  {submitError}
                </Alert>
              ) : null}

              <div className="flex items-start gap-2 rounded-surface border border-line bg-paper px-3.5 py-3 text-xs text-ink-soft">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ink-faint" />
                <p>
                  {!priced ? "Contact the branch to confirm pricing." : cents === 0 ? "No payment required." :
                    demoPayments ? <>Test deposit of <strong>ETB {due} (50%)</strong>. This books a real appointment. No money will be collected.</> :
                    <>Pay <strong>ETB {due} now (50%)</strong> and ETB {balance} at the branch.
                    Your time is held for up to 10 minutes during Chapa checkout. Payment confirms your booking.
                    Rescheduling transfers your deposit. Cancellations go to manual refund review.</>}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Button
            variant="ghost"
            onClick={() => goTo(step === 3 && eligibleProviders.length === 1 ? 1 : Math.max(1, step - 1) as Step)}
            disabled={step === 1}
            leadingIcon={<ArrowLeft className="size-4" />}
          >
            Back
          </Button>

          {step < 3 ? (
            <Button
              onClick={() => {
                if (step === 1 && eligibleProviders.length === 1) {
                  setProviderId(eligibleProviders[0]!.id);
                  goTo(3);
                } else goTo((step + 1) as Step);
              }}
              disabled={step === 1 ? !service || !priced : !providerId}
            >
              Continue
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : step === 3 ? (
            <Button onClick={() => goTo(4)} disabled={!selectedSlot}>
              Continue
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <Button onClick={confirm} loading={submitting} disabled={!user || !priced}>
              {submitting ? "Holding your slot" : cents > 0 && demoPayments ? "Pay & confirm (test)" : cents > 0 ? "Pay ETB " + due + " with Chapa" : "Confirm booking"}
            </Button>
          )}
        </div>
      </div>

      <aside className="min-w-0 lg:col-span-4">
        <div className="sticky top-24">
          <Card className="p-5">
            <p className="eyebrow">Your booking</p>
            <p className="mt-1.5 text-lead font-semibold text-ink">{business.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-ink-faint">
              <MapPin aria-hidden="true" className="size-3" />
              {branch.area ? `${branch.area}, ` : ""}
              {branch.address}
            </p>

            <div className="mt-4 space-y-3 border-t border-line pt-4">
              <SummaryRow label="Service" value={service?.name ?? "Not chosen"} />
              <SummaryRow label="Provider" value={provider?.displayName ?? "Not chosen"} />
              <SummaryRow
                label="Date"
                value={step >= 3 ? formatLongDate(dateKey, branch.timezone) : "Not chosen"}
              />
              <SummaryRow
                label="Time"
                value={
                  selectedSlot
                    ? (slots?.slots.find((slot) => slot.startsAt === selectedSlot)?.timeLabel ??
                      new Intl.DateTimeFormat("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: branch.timezone,
                        hour12: false,
                      }).format(new Date(selectedSlot)))
                    : "Not chosen"
                }
              />
              <SummaryRow
                label="Duration"
                value={service ? formatDuration(service.durationMinutes) : "Not chosen"}
              />
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                <span className="text-ui text-ink-faint">Price</span>
                <span className="tabular text-lead font-semibold text-ink">
                  {service ? formatMoney(service.price, service.currency) : "Not chosen"}
                </span>
              </div>
            </div>

            <p className="mt-4 border-t border-line pt-3 text-micro leading-relaxed text-ink-faint">
              Times are in {branch.timezone}. {priced && cents > 0 && demoPayments ? "Test checkout. No charge." : priced && cents > 0 ? "Pay ETB " + due + " to book and ETB " + balance + " at the branch." : ""}
            </p>
          </Card>
        </div>
      </aside>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-xs text-ink-faint">{label}</span>
      <span className="max-w-[65%] text-right text-ui font-medium text-ink">{value}</span>
    </div>
  );
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

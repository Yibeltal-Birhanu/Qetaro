"use client";

import Image from "next/image";
import { savePortrait } from "@/app/dashboard/team/actions";
import { PortraitPicker } from "./portrait-picker";
import { businessTypes } from "@/lib/business-types";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { CalendarClock, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { apiDelete, apiPatch, apiPost, apiRequest, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface TeamProvider {
  photoId: string | null;
  id: string;
  displayName: string;
  title: string | null;
  specialty: string | null;
  branchId: string;
  branchName: string;
  active: boolean;
  serviceIds: string[];
  appointmentCount: number;
  schedules: {
    id: string;
    weekday: number;
    startLabel: string;
    endLabel: string;
  }[];
}

export function TeamManager({
  category,
  branchId,
  providers,
  services,
}: {
  category: keyof typeof businessTypes;
  branchId: string;
  providers: TeamProvider[];
  services: { id: string; name: string }[];
}) {
  const type = businessTypes[category];
  const router = useRouter();
  const [photo, setPhoto] = useState<File | null>(null);
  const [editing, setEditing] = useState<TeamProvider | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    displayName: "",
    title: "",
    specialty: "",
    bio: "",
    serviceIds: [] as string[],
    schedule: [] as { weekday: string; start: string; end: string }[],
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scheduleDraft, setScheduleDraft] = useState<Record<string, { weekday: string; start: string; end: string }>>({});

  function draftFor(providerId: string) {
    return scheduleDraft[providerId] ?? { weekday: "1", start: "09:00", end: "17:00" };
  }

  const closeDialog = useCallback(() => {
    if (pending) return;
    setOpen(false);
    setEditing(null);
    setPhoto(null);
    setError(null);
  }, [pending]);

  async function updatePortrait() {
    if (!editing || !photo || pending) return;
    setPending(true);
    setError(null);
    try {
      const failure = await savePortrait(editing.id, photo);
      if (failure) return setError(failure);
      setEditing(null);
      setPhoto(null);
      router.refresh();
    } catch {
      setError("The photo could not be saved. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function createProvider(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("provider", JSON.stringify({ ...form, branchId }));
      if (photo) body.set("photo", photo);
      await apiRequest("/api/v1/business/providers", { method: "POST", body });
      setPhoto(null);
      setOpen(false);
      setForm({
        displayName: "",
        title: "",
        specialty: "",
        bio: "",
        serviceIds: [],
        schedule: [],
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The provider could not be added.",
      );
    } finally {
      setPending(false);
    }
  }

  async function addSchedule(providerId: string) {
    const draft = draftFor(providerId);
    setError(null);
    try {
      await apiPost(`/api/v1/business/providers/${providerId}/schedules`, {
        weekday: Number(draft.weekday),
        start: draft.start,
        end: draft.end,
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The schedule could not be added.",
      );
    }
  }

  async function removeSchedule(providerId: string, scheduleId: string) {
    setError(null);
    try {
      await apiDelete(`/api/v1/business/providers/${providerId}/schedules/${scheduleId}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The schedule could not be removed.",
      );
    }
  }

  async function toggleActive(providerId: string, active: boolean) {
    setError(null);
    try {
      await apiPatch(`/api/v1/business/providers/${providerId}`, { active });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The provider could not be updated.",
      );
    }
  }

  async function saveServices(providerId: string, serviceIds: string[]) {
    setError(null);
    try {
      await apiPatch(`/api/v1/business/providers/${providerId}`, { serviceIds });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The services could not be updated.",
      );
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-faint">
          {providers.length} {providers.length === 1 ? type.person : type.team.toLowerCase()}. Availability
          is the overlap of the branch hours and the provider&apos;s weekly schedule.
        </p>
        <Button size="sm" onClick={() => setOpen(true)} leadingIcon={<UserPlus className="size-4" />}>
          Add {type.person}
        </Button>
      </div>

      {error ? (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {providers.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={Users}
          title={`No ${type.team.toLowerCase()} yet`}
          description="Add each person customers can book with, then give them a weekly schedule."
          action={
            <Button size="sm" onClick={() => setOpen(true)}>
              Add the first provider
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 space-y-3">
          {providers.map((provider) => {
            const draft = draftFor(provider.id);
            return (
              <li key={provider.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="flex size-14 shrink-0 overflow-hidden items-center justify-center rounded-full border border-line bg-brand-soft text-xs font-semibold text-brand-strong"
                      >
                        {provider.photoId ? <Image unoptimized width={56} height={56} alt=""
                          src={"/api/v1/photos/" + provider.photoId} className="size-full object-cover" /> : provider.displayName
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? "")
                          .join("")}
                      </span>
                      <div>
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                          {provider.displayName}
                          {!provider.active ? (
                            <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-micro font-medium text-ink-faint">
                              Inactive
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-ink-soft">
                          {provider.specialty ?? provider.title ?? "Provider"} ·{" "}
                          {provider.branchName} · {provider.appointmentCount} bookings
                        </p>
                        <button type="button" className="mt-1 text-sm font-medium text-brand underline underline-offset-4"
                          onClick={() => { setError(null); setEditing(provider); }}>
                          {provider.photoId ? "Change photo" : "Add photo"}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleActive(provider.id, !provider.active)}
                      className="text-xs font-medium text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
                    >
                      {provider.active ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>

                  <div className="mt-3 grid gap-4 border-t border-line pt-3 sm:grid-cols-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-faint">
                        <CalendarClock aria-hidden="true" className="size-3.5" />
                        Weekly schedule
                      </p>
                      {provider.schedules.length === 0 ? (
                        <p className="mt-2 text-xs text-ink-faint">
                          No working hours yet, so this provider has no slots.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {provider.schedules.map((schedule) => (
                            <li
                              key={schedule.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-ink-soft">
                                {WEEKDAYS[schedule.weekday]}
                              </span>
                              <span className="flex items-center gap-2">
                                <span className="tabular text-ink">
                                  {schedule.startLabel} to {schedule.endLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeSchedule(provider.id, schedule.id)}
                                  aria-label={`Remove ${WEEKDAYS[schedule.weekday]} schedule`}
                                  className="rounded p-1 text-ink-faint hover:bg-danger-soft hover:text-danger"
                                >
                                  <Trash2 aria-hidden="true" className="size-4" />
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-2 flex flex-wrap items-end gap-1.5">
                        <div>
                          <label
                            htmlFor={`weekday-${provider.id}`}
                            className="sr-only"
                          >
                            Weekday
                          </label>
                          {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
                          <Select
                            id={`weekday-${provider.id}`}
                            className="h-8 w-28 text-xs"
                            value={draft.weekday}
                            onChange={(event) =>
                              setScheduleDraft({
                                ...scheduleDraft,
                                [provider.id]: { ...draft, weekday: event.target.value },
                              })
                            }
                          >
                            {WEEKDAYS.map((name, index) => (
                              <option key={name} value={index}>
                                {name}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <Input
                          aria-label="Start time"
                          type="time"
                          className="h-8 w-24 px-2 text-xs"
                          value={draft.start}
                          onChange={(event) =>
                            setScheduleDraft({
                              ...scheduleDraft,
                              [provider.id]: { ...draft, start: event.target.value },
                            })
                          }
                        />
                        <Input
                          aria-label="End time"
                          type="time"
                          className="h-8 w-24 px-2 text-xs"
                          value={draft.end}
                          onChange={(event) =>
                            setScheduleDraft({
                              ...scheduleDraft,
                              [provider.id]: { ...draft, end: event.target.value },
                            })
                          }
                        />
                        <Button size="sm" variant="secondary" onClick={() => addSchedule(provider.id)}>
                          <Plus aria-hidden="true" className="size-3.5" />
                          Add
                        </Button>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-faint">
                        Services offered
                      </p>
                      {services.length === 0 ? (
                        <p className="mt-2 text-xs text-ink-faint">
                          Add services first.
                        </p>
                      ) : (
                        <div className="mt-2 grid gap-1.5">
                          {services.map((service) => (
                            <Checkbox
                              key={service.id}
                              id={`provider-${provider.id}-service-${service.id}`}
                              label={service.name}
                              checked={provider.serviceIds.includes(service.id)}
                              onChange={(event) => {
                                const next = event.target.checked
                                  ? [...provider.serviceIds, service.id]
                                  : provider.serviceIds.filter((id) => id !== service.id);
                                void saveServices(provider.id, next);
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {editing && <Dialog open onClose={closeDialog} title={editing.displayName}
        description="Update this professional’s public portrait."
        footer={<>
          <Button variant="secondary" disabled={pending} onClick={closeDialog}>Cancel</Button>
          <Button disabled={!photo} loading={pending} onClick={updatePortrait}>Save photo</Button>
        </>}>
        <PortraitPicker currentId={editing.photoId} photo={photo} onChange={setPhoto} disabled={pending} />
        {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
      </Dialog>}

      <Dialog
        open={open}
        onClose={closeDialog}
        title={`Add a ${type.person}`}
        description={`Add a ${type.person} and select the services they offer.`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeDialog} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" form="provider-form" loading={pending}>
              Add {type.person}
            </Button>
          </>
        }
      >
        <form id="provider-form" onSubmit={createProvider} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <PortraitPicker photo={photo} onChange={setPhoto} disabled={pending} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="provider-name" label="Full name" required>
              <Input
                id="provider-name"
                value={form.displayName}
                onChange={(event) => setForm({ ...form, displayName: event.target.value })}
                placeholder={category === "CLINIC" ? "Dr. Selam Tesfaye" : "Selam Tesfaye"}
                maxLength={120}
                required
              />
            </Field>
            <Field id="provider-title" label="Role" hint={`Optional, for example senior ${type.person}.`}>
              <Input
                id="provider-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                maxLength={120}
              />
            </Field>
          </div>

          <Field id="provider-specialty" label="Specialty" hint="Optional. Shown in the booking flow.">
            <Input
              id="provider-specialty"
              value={form.specialty}
              onChange={(event) => setForm({ ...form, specialty: event.target.value })}
              maxLength={120}
            />
          </Field>

          <Field id="provider-bio" label="Short bio" hint="Optional.">
            <Textarea
              id="provider-bio"
              rows={2}
              maxLength={1000}
              value={form.bio}
              onChange={(event) => setForm({ ...form, bio: event.target.value })}
            />
          </Field>

          <fieldset>
            <legend className="text-ui font-medium text-ink">Services offered</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {services.length === 0 ? (
                <p className="text-xs text-ink-faint">
                  No services yet. You can assign them later.
                </p>
              ) : (
                services.map((service) => (
                  <Checkbox
                    key={service.id}
                    id={`new-provider-service-${service.id}`}
                    label={service.name}
                    checked={form.serviceIds.includes(service.id)}
                    onChange={(event) => {
                      setForm({
                        ...form,
                        serviceIds: event.target.checked
                          ? [...form.serviceIds, service.id]
                          : form.serviceIds.filter((id) => id !== service.id),
                      });
                    }}
                  />
                ))
              )}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-ui font-medium text-ink">Weekly schedule</legend>
            <p className="mt-0.5 text-xs text-ink-faint">
              Add one or more working windows. You can edit them after saving.
            </p>
            <div className="mt-2 space-y-2">
              {form.schedule.map((window, index) => (
                <div key={index} className="flex flex-wrap items-end gap-1.5">
                  {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
                  <Select
                    aria-label={`Weekday for window ${index + 1}`}
                    className="h-9 w-32 text-xs"
                    value={window.weekday}
                    onChange={(event) => {
                      const next = [...form.schedule];
                      next[index] = { ...window, weekday: event.target.value };
                      setForm({ ...form, schedule: next });
                    }}
                  >
                    {WEEKDAYS.map((name, weekday) => (
                      <option key={name} value={weekday}>
                        {name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    aria-label="Start time"
                    type="time"
                    className="h-9 w-28"
                    value={window.start}
                    onChange={(event) => {
                      const next = [...form.schedule];
                      next[index] = { ...window, start: event.target.value };
                      setForm({ ...form, schedule: next });
                    }}
                  />
                  <Input
                    aria-label="End time"
                    type="time"
                    className="h-9 w-28"
                    value={window.end}
                    onChange={(event) => {
                      const next = [...form.schedule];
                      next[index] = { ...window, end: event.target.value };
                      setForm({ ...form, schedule: next });
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Remove this window"
                    onClick={() =>
                      setForm({
                        ...form,
                        schedule: form.schedule.filter((_, i) => i !== index),
                      })
                    }
                    className="flex size-9 items-center justify-center rounded-control text-ink-faint hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setForm({
                    ...form,
                    schedule: [
                      ...form.schedule,
                      { weekday: "1", start: "09:00", end: "17:00" },
                    ],
                  })
                }
                leadingIcon={<Plus className="size-3.5" />}
              >
                Add working window
              </Button>
            </div>
          </fieldset>
        </form>
      </Dialog>
    </div>
  );
}

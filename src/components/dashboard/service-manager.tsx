"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock, Pencil, Plus, Users, Wrench } from "lucide-react";
import { apiPatch, apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { formatDuration, formatMoney } from "@/lib/datetime";

export interface EditableService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string | null;
  currency: string;
  active: boolean;
  providerCount: number;
  appointmentCount: number;
  providerIds: string[];
}

interface FormState {
  name: string;
  description: string;
  durationMinutes: string;
  price: string;
  active: boolean;
  providerIds: string[];
}

const blankForm: FormState = {
  name: "",
  description: "",
  durationMinutes: "30",
  price: "",
  active: true,
  providerIds: [],
};

export function ServiceManager({
  branchId,
  services,
  providers,
}: {
  branchId: string;
  services: EditableService[];
  providers: { id: string; displayName: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EditableService | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm({ ...blankForm, providerIds: providers.map((provider) => provider.id) });
    setError(null);
    setOpen(true);
  }

  function openEdit(service: EditableService) {
    setEditing(service);
    setForm({
      name: service.name,
      description: service.description ?? "",
      durationMinutes: String(service.durationMinutes),
      price: service.price ?? "",
      active: service.active,
      providerIds: service.providerIds,
    });
    setError(null);
    setOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const payload = {
      name: form.name,
      description: form.description,
      durationMinutes: Number(form.durationMinutes),
      price: form.price.trim() === "" ? null : Number(form.price),
      active: form.active,
      providerIds: form.providerIds,
    };

    try {
      if (editing) {
        await apiPatch(`/api/v1/business/services/${editing.id}`, payload);
      } else {
        await apiPost("/api/v1/business/services", { ...payload, branchId });
      }
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The service could not be saved.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-ink-faint">
          {services.length} {services.length === 1 ? "service" : "services"} · prices in
          Ethiopian Birr
        </p>
        <Button size="sm" onClick={openCreate} leadingIcon={<Plus className="size-4" />}>
          New service
        </Button>
      </div>

      {services.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={Wrench}
          title="No services yet"
          description="Add the treatments or consultations customers can book. Each service needs a duration so the right amount of time is reserved."
          action={
            <Button size="sm" onClick={openCreate}>
              Add the first service
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 space-y-2.5">
          {services.map((service) => (
            <li key={service.id}>
              <Card className="flex flex-wrap items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[14.5px] font-semibold text-ink">{service.name}</h2>
                    {!service.active ? (
                      <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10.5px] font-medium text-ink-faint">
                        Hidden
                      </span>
                    ) : null}
                  </div>
                  {service.description ? (
                    <p className="mt-0.5 max-w-xl text-[13px] text-ink-soft">
                      {service.description}
                    </p>
                  ) : null}
                  <p className="tabular mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-faint">
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="size-3" />
                      {formatDuration(service.durationMinutes)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users aria-hidden="true" className="size-3" />
                      {service.providerCount}{" "}
                      {service.providerCount === 1 ? "provider" : "providers"}
                    </span>
                    <span>{service.appointmentCount} bookings</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="tabular text-[14px] font-medium text-ink">
                    {formatMoney(service.price, service.currency)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openEdit(service)}
                    leadingIcon={<Pencil className="size-3.5" />}
                  >
                    Edit
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title={editing ? "Edit service" : "New service"}
        description="Duration sets how much provider time is reserved. Providers only appear in the public booking flow for services they offer."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" form="service-form" loading={pending}>
              {editing ? "Save changes" : "Create service"}
            </Button>
          </>
        }
      >
        <form id="service-form" onSubmit={submit} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <Field id="service-name" label="Service name" required>
            <Input
              id="service-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="General consultation"
              maxLength={120}
              required
            />
          </Field>

          <Field id="service-description" label="Description" hint="Optional, shown on the business page.">
            <Textarea
              id="service-description"
              rows={2}
              maxLength={600}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="service-duration" label="Duration (minutes)" required>
              <Input
                id="service-duration"
                type="number"
                min={5}
                max={480}
                step={5}
                value={form.durationMinutes}
                onChange={(event) =>
                  setForm({ ...form, durationMinutes: event.target.value })
                }
                required
              />
            </Field>
            <Field id="service-price" label="Price (ETB)" hint="Leave blank for price on request.">
              <Input
                id="service-price"
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
                placeholder="500"
              />
            </Field>
          </div>

          <Checkbox
            id="service-active"
            label="Show this service to customers"
            description="Hidden services cannot be booked online but stay on past appointments."
            checked={form.active}
            onChange={(event) => setForm({ ...form, active: event.target.checked })}
          />

          <fieldset>
            <legend className="text-[13px] font-medium text-ink">Who provides it</legend>
            <p className="mt-0.5 text-[12.5px] text-ink-faint">
              Leave all unticked if you will assign providers later.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {providers.length === 0 ? (
                <p className="text-[12.5px] text-ink-faint">
                  No providers yet. Add them under Team.
                </p>
              ) : (
                providers.map((provider) => (
                  <Checkbox
                    key={provider.id}
                    id={`service-provider-${provider.id}`}
                    label={provider.displayName}
                    checked={form.providerIds.includes(provider.id)}
                    onChange={(event) => {
                      setForm({
                        ...form,
                        providerIds: event.target.checked
                          ? [...form.providerIds, provider.id]
                          : form.providerIds.filter((id) => id !== provider.id),
                      });
                    }}
                  />
                ))
              )}
            </div>
          </fieldset>
        </form>
      </Dialog>
    </div>
  );
}

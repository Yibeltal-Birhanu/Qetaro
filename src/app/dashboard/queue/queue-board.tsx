"use client";

import { useState, useTransition } from "react";
import type { openTickets } from "@/modules/queue/service";
import { canTransitionQueueTicket, QUEUE_TICKET_STATUSES } from "@/modules/queue/rules";
import { QUEUE_STATUS_LABEL } from "@/modules/queue/rules";
import { Field, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

type Board = { tickets: Awaited<ReturnType<typeof openTickets>>; requestId: string };
const labels = {
  WAITING: "Requeue", CALLED: "Call", SERVING: "Start", COMPLETED: "Complete",
  SKIPPED: "Skip", CANCELLED: "Cancel", NO_SHOW: "No show",
};

export function QueueBoard({ change, initial, services }: {
  initial: Board;
  services: { id: string; name: string }[];
  change: (form: FormData) => Promise<Board | { error: string }>;
}) {
  const [board, setBoard] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function submit(action: string, id = "", status = "", data = new FormData()) {
    if (pending) return;
    if (status === "CANCELLED" && !window.confirm("Cancel this walk-in ticket?")) return;
    data.set("action", action);
    data.set("id", id);
    data.set("status", status);
    setError("");
    start(async () => {
      try {
        const result = await change(data);
        if ("error" in result) setError(result.error);
        else setBoard(result);
      } catch {
        setError("Connection interrupted. Refresh the queue before retrying.");
      }
    });
  }

  return (
    <div className="mt-6 grid items-start gap-5 xl:grid-cols-[17rem_1fr]" aria-busy={pending}>
      <div className="rounded-surface border border-line bg-surface p-5">
        {services.length ? (
          <form onSubmit={(event) => {
            event.preventDefault();
            submit("issue", board.requestId, "", new FormData(event.currentTarget));
          }}>
            <Field id="service" label="Service" className="mb-4">
              <Select id="service" name="serviceId" defaultValue={services[0]!.id}>
                {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </Select>
            </Field>
            <Button type="submit" disabled={pending} className="w-full">Issue ticket</Button>
          </form>
        ) : <p>Add an active service before issuing tickets.</p>}
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Open tickets ({board.tickets.length})</h2>
          <Button variant="secondary" disabled={pending} onClick={() => submit("refresh")}>Refresh</Button>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        {!board.tickets.length && <p className="p-4 text-ink-soft">No open tickets today.</p>}
        {board.tickets.map((ticket) => (
          <article key={ticket.id} className="rounded-surface border border-line bg-surface p-5">
            <h3 className="font-semibold">#{ticket.number} · {ticket.service}</h3>
            <p className="mt-1 text-sm text-ink-soft">{QUEUE_STATUS_LABEL[ticket.status]} · Joined {ticket.joined}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {QUEUE_TICKET_STATUSES.filter((next) => canTransitionQueueTicket(ticket.status, next)).map((next) => (
                <Button key={next} disabled={pending} onClick={() => submit("change", ticket.id, next)}
                  variant={next === "CANCELLED" ? "danger" : next === "SKIPPED" || next === "NO_SHOW" ? "secondary" : "primary"}>
                  {labels[next]}
                </Button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

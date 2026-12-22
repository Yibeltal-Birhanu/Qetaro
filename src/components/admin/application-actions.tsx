"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ShieldX } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { Field, Select, Textarea } from "@/components/ui/field";

export function ApplicationActions({
  businessId,
  status,
  revision,
  canReinstate = false,
  onSaved,
}: {
  businessId: string;
  status: string;
  revision?: string;
  canReinstate?: boolean;
  onSaved: (status: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<"reject" | "suspend">("reject");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(payload: { decision: "approve" | "reject" | "suspend"; reason?: string }) {
    setPending(true);
    setError(null);
    try {
      await apiPost("/api/v1/admin/businesses/decision", { businessId, revision, ...payload });
      setOpen(false);
      onSaved({ approve: "APPROVED", reject: "REJECTED", suspend: "SUSPENDED" }[payload.decision]);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError ? caught.message : "The decision could not be saved.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && !open && <Alert className="w-full" tone="danger">{error}</Alert>}
      {status !== "APPROVED" ? (
        <Button
          size="sm"
          onClick={() => decide({ decision: "approve" })}
          disabled={pending || (!revision && !canReinstate)}
          leadingIcon={<Check className="size-4" />}
        >
          {canReinstate ? "Reinstate" : "Approve"}
        </Button>
      ) : null}

      {status !== "SUSPENDED" ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setDecision("suspend");
            setReason("");
            setError(null);
            setOpen(true);
          }}
          leadingIcon={<ShieldX className="size-4" />}
        >
          Suspend
        </Button>
      ) : null}

      {status === "PENDING_REVIEW" ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDecision("reject");
            setReason("");
            setError(null);
            setOpen(true);
          }}
        >
          Reject
        </Button>
      ) : null}

      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title={decision === "reject" ? "Reject this application" : "Suspend this business"}
        description="The note is shown to the owner in their dashboard."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() => decide({ decision, reason })}
            >
              {decision === "reject" ? "Reject application" : "Suspend business"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field id="decision-type" label="Decision">
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select
              id="decision-type"
              value={decision}
              onChange={(event) => setDecision(event.target.value as "reject" | "suspend")}
            >
              <option value="reject">Reject application</option>
              <option value="suspend">Suspend business</option>
            </Select>
          </Field>
          <Field id="decision-reason" label="Reason" required hint="At least 5 characters.">
            <Textarea
              id="decision-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="For example: the address could not be verified."
            />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiPost, ApiRequestError } from "@/lib/client";

export function ManageButton({
  label,
  subject,
  values,
  children,
  danger,
  primary,
}: {
  label: string;
  subject: string;
  values: Record<string, string>;
  children?: ReactNode;
  danger?: boolean;
  primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const toast = useToast();
  return (
    <>
      <Button
        variant={primary ? "primary" : danger ? "danger" : "secondary"}
        size="sm"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog
        title={label}
        description={subject}
        open={open}
        onClose={() => {
          if (!saving) setOpen(false);
        }}
      >
        <form
          className="space-y-4 text-sm [&_input]:mt-1 [&_input]:block [&_input]:w-full [&_input]:rounded-control [&_input]:border [&_input]:border-line-strong [&_input]:p-3 [&_label]:block [&_select]:mt-1 [&_select]:w-full [&_select]:rounded-control [&_select]:border [&_select]:p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (saving) return;
            const payload = { ...Object.fromEntries(new FormData(e.currentTarget)), ...values };
            setError("");
            setSaving(true);
            try {
              await apiPost("/api/v1/admin/manage", payload);
              setOpen(false);
              toast.push({ title: "Change recorded", tone: "success" });
              router.refresh();
            } catch (err) {
              setError(
                err instanceof ApiRequestError
                  ? err.message
                  : "Could not confirm the change. Refresh to check the record.",
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          {children}
          <label>
            Reason for the audit log
            <input
              name="reason"
              minLength={5}
              maxLength={240}
              required
              placeholder="Leave out passwords and private details"
            />
          </label>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" variant={danger ? "danger" : "primary"}>
              Confirm
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

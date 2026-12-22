"use client";

import { useState, useTransition } from "react";
import { prepareIdUpload } from "@/lib/id-upload";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function ActionForm({ action, label, children, submit }: {
  action: string;
  label: string;
  children?: React.ReactNode;
  submit: (data: FormData) => Promise<string>;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      const upload = data.get("idPhoto");
      data.set("action", action);
      setError("");
      start(async () => {
        if (upload instanceof File) {
          try {
            data.set("idPhoto", await prepareIdUpload(upload));
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Choose another ID photo.");
            return;
          }
        }
        try {
          setError(await submit(data));
        } catch {
          setError(upload instanceof File
            ? "We couldn't confirm your submission. Check your connection and try again. Your details are still here."
            : "Connection interrupted. Refresh to check your changes.");
        }
      });
    }}>
      {children}
      {error && <Alert className="my-3" tone="danger">{error}</Alert>}
      <Button type="submit" loading={pending} className="min-h-11 w-full">{label}</Button>
    </form>
  );
}

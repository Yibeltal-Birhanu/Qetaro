"use client";

import { useState, useTransition } from "react";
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
      if (upload instanceof File && upload.size > 5 * 1024 * 1024) {
        setError("Choose an ID photo up to 5 MB.");
        return;
      }
      data.set("action", action);
      setError("");
      start(async () => {
        try {
          setError(await submit(data));
        } catch {
          setError("Connection interrupted. Refresh to check your changes.");
        }
      });
    }}>
      {children}
      {error && <Alert className="my-3" tone="danger">{error}</Alert>}
      <Button type="submit" loading={pending} className="min-h-11 w-full">{label}</Button>
    </form>
  );
}

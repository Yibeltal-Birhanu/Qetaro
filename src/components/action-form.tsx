"use client";

import { useState, useTransition } from "react";
import { prepareIdUpload } from "@/lib/id-upload";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function ActionForm({ action, label, children, submit }: {
  action: string;
  label: string;
  children?: React.ReactNode;
  submit: (data: FormData) => Promise<string | { destination: string }>;
}) {
  const [error, setError] = useState("");
  const [destination, setDestination] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (pending || destination) return;
      const data = new FormData(event.currentTarget);
      const upload = data.get("idPhoto");
      data.set("action", action);
      setError("");
      setUnconfirmed(false);
      start(async () => {
        if (upload instanceof File) {
          try {
            data.set("idPhoto", await prepareIdUpload(upload));
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Choose another ID photo.");
            return;
          }
        }
        let result;
        try {
          result = await submit(data);
        } catch {
          setUnconfirmed(true);
          return;
        }
        if (typeof result === "string") {
          setError(result);
          return;
        }
        setDestination(result.destination);
        window.location.assign(result.destination);
      });
    }}>
      {children}
      {error && <Alert className="my-3" tone="danger">{error}</Alert>}
      {unconfirmed && (
        <Alert className="my-3" tone="warning">
          We lost the response.{" "}
          <a href="/business" target="_blank" rel="noopener" className="underline">
            Check your business status in a new tab
          </a>{" "}
          before trying again.
        </Alert>
      )}
      {destination && (
        <Alert className="my-3" tone="success">
          {action === "apply" || action === "identity" ? "Submitted for review. " : ""}
          <a className="underline" href={destination}>Continue</a>
        </Alert>
      )}
      <Button type="submit" loading={pending || !!destination} className="min-h-11 w-full">{label}</Button>
    </form>
  );
}

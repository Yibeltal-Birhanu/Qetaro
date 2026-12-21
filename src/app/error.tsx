"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full border border-danger/25 bg-danger-soft text-danger">
        <TriangleAlert aria-hidden="true" className="size-5" />
      </span>
      <h1 className="display mt-5 text-3xl text-ink">Something went wrong</h1>
      <p className="mt-2 max-w-md text-[14px] text-ink-soft">
        The page could not finish loading. If the local database is not running, start it
        and try again.
      </p>
      {error.digest ? (
        <p className="tabular mt-2 text-[11.5px] text-ink-faint">Reference {error.digest}</p>
      ) : null}
      <div className="mt-6">
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}

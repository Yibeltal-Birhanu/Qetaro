import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-ink-faint">
        <MapPinOff aria-hidden="true" className="size-5" />
      </span>
      <p className="eyebrow mt-5">404</p>
      <h1 className="display mt-2 text-4xl text-ink">This page could not be found</h1>
      <p className="mt-2 max-w-md text-[14px] text-ink-soft">
        The link may be old, or the business may no longer be listed. The directory is the
        best place to start again.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className={buttonClass({})}>
          Find a business
        </Link>
        <Link href="/appointments" className={buttonClass({ variant: "secondary" })}>
          My appointments
        </Link>
      </div>
    </div>
  );
}

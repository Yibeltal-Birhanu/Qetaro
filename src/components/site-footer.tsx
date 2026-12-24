import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-line bg-surface">
      <div className="shell flex flex-wrap items-center justify-between gap-5 py-7 text-sm text-ink-soft">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold text-ink">
          <BrandLogo />
        </Link>
        <p>Hawassa, Ethiopia · All times in East Africa Time</p>
        <Link href="/business" className="font-medium text-brand hover:underline">
          Register a business
        </Link>
      </div>
    </footer>
  );
}

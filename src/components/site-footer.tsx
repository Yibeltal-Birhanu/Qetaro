import Link from "next/link";
import { BrandMark } from "@/components/site-header";

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-line bg-surface">
      <div className="shell flex flex-wrap items-center justify-between gap-5 py-7 text-sm text-ink-soft">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold text-ink">
          <BrandMark className="size-6" /> Qetaro <span lang="am">ቀጠሮ</span>
        </Link>
        <p>Hawassa, Ethiopia · All times in East Africa Time</p>
        <Link href="/dashboard" className="font-medium text-brand hover:underline">
          Business dashboard
        </Link>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { BrandMark } from "@/components/site-header";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-paper">
      <div className="shell flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-6" />
            <span className="text-[15px] font-semibold tracking-[-0.01em]">Qetaro</span>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-faint">
            Appointments and walk-in queues for local businesses in Hawassa. Book in
            seconds, arrive at the right time.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-[13px]">
          <Link href="/" className="text-ink-soft hover:text-ink">
            Find a business
          </Link>
          <Link href="/appointments" className="text-ink-soft hover:text-ink">
            My appointments
          </Link>
          <Link href="/dashboard" className="text-ink-soft hover:text-ink">
            For business
          </Link>
          <Link href="/login" className="text-ink-soft hover:text-ink">
            Sign in
          </Link>
        </div>
      </div>
      <div className="shell flex flex-col gap-1 border-t border-line py-4 text-[12px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
        <p>Hawassa, Sidama, Ethiopia</p>
        <p>All times are East Africa Time (Africa/Addis_Ababa).</p>
      </div>
    </footer>
  );
}

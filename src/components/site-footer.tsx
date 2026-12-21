import Link from "next/link";
import { MapPin } from "lucide-react";
import { BrandMark } from "@/components/site-header";

const CITIZEN_LINKS = [
  { href: "/", label: "Find a business" },
  { href: "/appointments", label: "My appointments" },
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create account" },
];

const BUSINESS_LINKS = [
  { href: "/register", label: "Register your organization" },
  { href: "/dashboard", label: "Business dashboard" },
  { href: "/login", label: "Staff sign in" },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line-inverse bg-night text-ink-inverse">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-6" />
            <span className="text-lead font-semibold tracking-[-0.01em]">Qetaro</span>
            <span lang="am" className="text-xs font-medium text-ink-inverse/60">
              ቀጠሮ
            </span>
          </div>
          <p className="mt-3 max-w-sm text-ui leading-relaxed text-ink-inverse/75">
            One platform. Every service. Less waiting. Qetaro connects Hawassa with
            verified clinics, salons, barbershops and spas, so appointments and
            walk-in queues are organized and transparent.
          </p>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-inverse/60">
            <MapPin aria-hidden="true" className="size-3.5" />
            Hawassa, Sidama, Ethiopia
          </p>
        </div>

        <nav aria-label="For citizens" className="lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-inverse/55">
            For citizens
          </p>
          <ul className="mt-3 space-y-2.5">
            {CITIZEN_LINKS.map((link) => (
              <li key={link.href + link.label}>
                <Link
                  href={link.href}
                  className="text-ui text-ink-inverse/85 hover:text-ink-inverse"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="For businesses" className="min-w-0 lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-inverse/55">
            For institutions
          </p>
          <ul className="mt-3 space-y-2.5">
            {BUSINESS_LINKS.map((link) => (
              <li key={link.href + link.label}>
                <Link
                  href={link.href}
                  className="text-ui text-ink-inverse/85 hover:text-ink-inverse"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-line-inverse">
        <div className="shell flex flex-col gap-2 py-4 text-xs text-ink-inverse/60 sm:flex-row sm:items-center sm:justify-between">
          <p>Qetaro. Built for Hawassa.</p>
          <p>All times are East Africa Time (Africa/Addis_Ababa).</p>
        </div>
      </div>
    </footer>
  );
}

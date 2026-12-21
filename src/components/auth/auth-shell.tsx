import Link from "next/link";
import { CalendarCheck, LockKeyhole, Timer } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/site-header";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="shell grid gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-5 lg:pt-8">
        <Link href="/" className="inline-flex items-center gap-2.5 text-ink">
          <BrandMark className="size-8" />
          <span className="text-[17px] font-semibold tracking-[-0.02em]">Qetaro</span>
        </Link>
        <p className="eyebrow mt-8">{eyebrow}</p>
        <h1 className="display mt-2 text-4xl text-ink sm:text-5xl">{title}</h1>
        <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-ink-soft">
          {description}
        </p>

        <ul className="mt-7 space-y-3">
          {[
            {
              icon: CalendarCheck,
              title: "Real slots, held instantly",
              body: "Double bookings are prevented on the server, not with a disabled button.",
            },
            {
              icon: Timer,
              title: "Change plans without a phone call",
              body: "See your upcoming visits and cancel before the branch cutoff.",
            },
            {
              icon: LockKeyhole,
              title: "Only what you need",
              body: "A name and a mobile number. No clinical details are collected.",
            },
          ].map((item) => (
            <li key={item.title} className="flex gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-line bg-surface text-brand">
                <item.icon aria-hidden="true" className="size-4" />
              </span>
              <span>
                <span className="block text-[13.5px] font-semibold text-ink">
                  {item.title}
                </span>
                <span className="block text-[12.5px] leading-snug text-ink-faint">
                  {item.body}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-7 lg:pl-8">
        <div className="rounded-[10px] border border-line bg-surface p-6 sm:p-8">
          {children}
        </div>
        <p className="mt-3 px-1 text-[11.5px] leading-relaxed text-ink-faint">
          By continuing you agree to use Qetaro for booking only. For medical
          emergencies, go to the nearest health facility instead of booking online.
        </p>
      </div>
    </div>
  );
}

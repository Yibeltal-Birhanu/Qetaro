import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function AdminNotFound() {
  return (
    <section className="py-12">
      <h1 className="display text-2xl">Page unavailable</h1>
      <p className="my-4 text-ink-soft">This page is unavailable in the admin workspace.</p>
      <Link href="/admin" className={buttonClass()}>Back to overview</Link>
    </section>
  );
}
